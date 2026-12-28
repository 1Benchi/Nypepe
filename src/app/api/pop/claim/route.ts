import { NextRequest, NextResponse } from "next/server";
import { isAddress, verifyMessage, type Address, type Hex } from "viem";
import { z } from "zod";
import {
  CLAIM_MEMO_HEX,
  getRobinhoodPublicClient,
  getRobinhoodWalletClient,
  getServerConfig,
} from "@/lib/web3/chain";
import { checkWalletEligibility } from "@/lib/web3/eligibility";
import { computeRewardEthWei } from "@/lib/web3/eth-price";
import { buildClaimMessage, verifyClaimChallenge } from "@/lib/web3/hmac";

export const dynamic = "force-dynamic";

// In-process per-address mutex to prevent concurrent double-clicks inside the same block
const inFlightAddresses = new Set<string>();

const ClaimBodySchema = z.object({
  address: z.string().min(1),
  payload: z.object({
    address: z.string().min(1),
    issuedAt: z.number(),
    expiresAt: z.number(),
    nonce: z.string().min(1),
  }),
  hmac: z.string().min(1),
  signature: z.string().min(1),
});

export async function POST(req: NextRequest) {
  let lockKey: string | null = null;

  try {
    const raw = await req.json();
    const parsed = ClaimBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { status: "INVALID_REQUEST", message: "Invalid claim request payload." },
        { status: 400 }
      );
    }

    const { address, payload, hmac, signature } = parsed.data;
    if (!isAddress(address)) {
      return NextResponse.json(
        { status: "INVALID_ADDRESS", message: "Invalid wallet address." },
        { status: 400 }
      );
    }

    const addrLower = address.toLowerCase();
    if (payload.address.toLowerCase() !== addrLower) {
      return NextResponse.json(
        { status: "ADDRESS_MISMATCH", message: "Signed challenge does not match wallet address." },
        { status: 400 }
      );
    }

    // 1. Verify stateless HMAC token + 5-min TTL
    const hmacCheck = verifyClaimChallenge(payload, hmac);
    if (!hmacCheck.valid) {
      return NextResponse.json(
        { status: "INVALID_CHALLENGE", message: hmacCheck.reason || "Invalid challenge." },
        { status: 401 }
      );
    }

    // 2. Verify EIP-191 wallet signature
    const expectedMessage = buildClaimMessage(payload);
    const sigValid = await verifyMessage({
      address: address as Address,
      message: expectedMessage,
      signature: signature as Hex,
    }).catch(() => false);

    if (!sigValid) {
      return NextResponse.json(
        { status: "INVALID_SIGNATURE", message: "Wallet signature verification failed." },
        { status: 401 }
      );
    }

    // 3. Acquire in-process mutex against simultaneous double-click race conditions
    if (inFlightAddresses.has(addrLower)) {
      return NextResponse.json(
        {
          status: "ALREADY_PROCESSING",
          message: "A claim for this wallet is already broadcasting.",
        },
        { status: 409 }
      );
    }
    lockKey = addrLower;
    inFlightAddresses.add(lockKey);

    // 4. Re-run all 3 live on-chain eligibility checks statelessly
    const eligibility = await checkWalletEligibility(address);
    const cfg = getServerConfig();
    const treasury = getRobinhoodWalletClient();
    const publicClient = getRobinhoodPublicClient();

    // 5. Never fabricate a fake TX hash when treasury isn't armed or dry-run is true
    if (cfg.dryRun || !treasury || !publicClient) {
      return NextResponse.json({
        status: "TREASURY_NOT_ARMED",
        eligibility,
        message:
          "Treasury payouts are currently paused until launch. Zero fake TX hashes are ever generated.",
      });
    }

    if (!eligibility.eligible) {
      const code =
        eligibility.reason === "ALREADY_POPPED" ||
        eligibility.reason === "TRANSFERRED_FROM_CLAIMED_WALLET"
          ? 409
          : 400;
      return NextResponse.json(
        {
          status: eligibility.reason,
          eligibility,
          message: eligibility.message,
        },
        { status: code }
      );
    }

    // 6. Compute live $10 ETH spot amount capped by CLAIM_MAX_ETH_PER_POP
    const quote = await computeRewardEthWei(
      cfg.rewardUsd,
      cfg.fallbackEth,
      cfg.maxEthCap
    );

    // 7. Broadcast native ETH transfer with permanent "NYPEPE27" hex memo calldata
    const txHash = await treasury.walletClient.sendTransaction({
      account: treasury.account,
      chain: treasury.chain,
      to: address as Address,
      value: quote.ethWei,
      data: CLAIM_MEMO_HEX,
    });

    await publicClient.waitForTransactionReceipt({ hash: txHash });

    const explorerUrl = cfg.explorerUrl ? `${cfg.explorerUrl}/tx/${txHash}` : undefined;

    return NextResponse.json({
      status: "POPPED",
      txHash,
      explorerUrl,
      ethSent: quote.ethFormatted,
      ethUsdPrice: quote.ethUsdPrice,
      priceSource: quote.priceSource,
      message: `Cheers! Sent ${quote.ethFormatted} ETH (~$${cfg.rewardUsd}) to your Robinhood wallet.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "CLAIM_ERROR",
        message:
          err instanceof Error
            ? err.message
            : "Unexpected error while broadcasting reward payout.",
      },
      { status: 500 }
    );
  } finally {
    if (lockKey) {
      inFlightAddresses.delete(lockKey);
    }
  }
}
