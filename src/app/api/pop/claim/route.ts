import { NextRequest, NextResponse } from "next/server";
import {
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { z } from "zod";
import { checkWalletEligibility } from "@/lib/web3/eligibility";
import { buildClaimMessage, verifyClaimChallenge } from "@/lib/web3/hmac";
import { computeRewardSolLamports } from "@/lib/web3/sol-price";
import {
  CLAIM_MEMO_TEXT,
  MEMO_PROGRAM_ID,
  buildSolscanTxUrl,
  getServerConfig,
  getSolanaConnection,
  getTreasuryKeypair,
  isValidSolanaAddress,
} from "@/lib/web3/solana";

export const dynamic = "force-dynamic";

// In-process per-address mutex to prevent concurrent double-clicks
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

    const { address: rawAddr, payload, hmac, signature } = parsed.data;
    const address = rawAddr.trim();

    if (!isValidSolanaAddress(address)) {
      return NextResponse.json(
        { status: "INVALID_ADDRESS", message: "Invalid Solana wallet address." },
        { status: 400 }
      );
    }

    if (payload.address !== address) {
      return NextResponse.json(
        {
          status: "ADDRESS_MISMATCH",
          message: "Signed challenge does not match wallet address.",
        },
        { status: 400 }
      );
    }

    // 1. Verify stateless HMAC challenge + 5-min TTL
    const hmacCheck = verifyClaimChallenge(payload, hmac);
    if (!hmacCheck.valid) {
      return NextResponse.json(
        { status: "INVALID_CHALLENGE", message: hmacCheck.reason || "Invalid challenge." },
        { status: 401 }
      );
    }

    // 2. Verify Solana Ed25519 signature (base58)
    const expectedMessage = buildClaimMessage(payload);
    let sigValid = false;
    try {
      const msgBytes = new TextEncoder().encode(expectedMessage);
      const sigBytes = bs58.decode(signature);
      const pubkeyBytes = new PublicKey(address).toBytes();
      sigValid =
        sigBytes.length === 64 &&
        nacl.sign.detached.verify(msgBytes, sigBytes, pubkeyBytes);
    } catch {
      sigValid = false;
    }

    if (!sigValid) {
      return NextResponse.json(
        { status: "INVALID_SIGNATURE", message: "Wallet signature verification failed." },
        { status: 401 }
      );
    }

    // 3. Acquire in-process mutex against simultaneous double-click race conditions
    if (inFlightAddresses.has(address)) {
      return NextResponse.json(
        {
          status: "ALREADY_PROCESSING",
          message: "A claim for this wallet is already broadcasting.",
        },
        { status: 409 }
      );
    }
    lockKey = address;
    inFlightAddresses.add(lockKey);

    // 4. Re-run all 3 stateless Solana on-chain checks
    const eligibility = await checkWalletEligibility(address);
    const cfg = getServerConfig();
    const treasury = getTreasuryKeypair();

    // 5. Never fabricate a fake TX hash when treasury isn't armed or dry-run is true
    if (cfg.dryRun || !treasury || !cfg.tokenCA) {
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

    // 6. Compute live $10 SOL lamports capped by CLAIM_MAX_SOL_PER_POP
    const quote = await computeRewardSolLamports(
      cfg.rewardUsd,
      cfg.fallbackSol,
      cfg.maxSolCap
    );

    // 7. Broadcast SOL transfer + permanent SPL Memo "PEPE27"
    const connection = getSolanaConnection();
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: treasury.publicKey,
        toPubkey: new PublicKey(address),
        lamports: quote.lamports,
      }),
      new TransactionInstruction({
        keys: [{ pubkey: treasury.publicKey, isSigner: true, isWritable: false }],
        programId: MEMO_PROGRAM_ID,
        data: Buffer.from(CLAIM_MEMO_TEXT, "utf-8"),
      })
    );

    const txSig = await sendAndConfirmTransaction(connection, tx, [treasury], {
      commitment: "confirmed",
    });

    return NextResponse.json({
      status: "POPPED",
      txHash: txSig,
      explorerUrl: buildSolscanTxUrl(cfg.explorerUrl, txSig),
      solSent: quote.solFormatted,
      solUsdPrice: quote.solUsdPrice,
      priceSource: quote.priceSource,
      message: `Cheers! Sent ${quote.solFormatted} SOL (~$${cfg.rewardUsd}) to your Solana wallet.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "CLAIM_ERROR",
        message:
          err instanceof Error
            ? err.message
            : "Unexpected error while broadcasting SOL reward payout.",
      },
      { status: 500 }
    );
  } finally {
    if (lockKey) {
      inFlightAddresses.delete(lockKey);
    }
  }
}
