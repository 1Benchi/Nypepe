import {
  PublicKey,
  type ParsedInstruction,
  type PartiallyDecodedInstruction,
} from "@solana/web3.js";
import {
  CLAIM_MEMO_TEXT,
  MEMO_PROGRAM_ID,
  buildSolscanTxUrl,
  getServerConfig,
  getSolanaConnection,
  getTreasuryKeypair,
  isValidSolanaAddress,
} from "@/lib/web3/solana";

import { fetchTokenUsdPrice } from "@/lib/web3/token-price";

export type EligibilityReason =
  | "ELIGIBLE"
  | "NEED_MIN_HOLD_USD"
  | "PRICE_UNAVAILABLE"
  | "ALREADY_POPPED"
  | "TRANSFERRED_FROM_CLAIMED_WALLET"
  | "NOT_CONFIGURED"
  | "INVALID_ADDRESS"
  | "RPC_ERROR";

export interface EligibilityResult {
  valid: boolean;
  eligible: boolean;
  reason: EligibilityReason;
  address: string;
  balanceFormatted: string | null;
  holdingUsd: number | null;
  holdingUsdFormatted: string | null;
  minHoldUsd: number;
  shortfallFormatted?: string;
  claimTxHash?: string;
  explorerTxUrl?: string;
  taintedSender?: string;
  message: string;
}

// Short 15-second in-memory cache of treasury payout memos to keep public RPC fast
let treasuryClaimCache: {
  fetchedAt: number;
  treasuryPubkey: string;
  claimedMap: Map<string, string>;
} | null = null;

const CLAIM_CACHE_TTL_MS = 15_000;

function isParsedInstruction(
  ix: ParsedInstruction | PartiallyDecodedInstruction
): ix is ParsedInstruction {
  return "parsed" in ix;
}

async function getClaimedWalletsMap(
  treasuryPubkey: PublicKey
): Promise<Map<string, string>> {
  const key = treasuryPubkey.toBase58();
  if (
    treasuryClaimCache &&
    treasuryClaimCache.treasuryPubkey === key &&
    Date.now() - treasuryClaimCache.fetchedAt < CLAIM_CACHE_TTL_MS
  ) {
    return treasuryClaimCache.claimedMap;
  }

  const connection = getSolanaConnection();
  const claimedMap = new Map<string, string>();
  const sigs = await connection.getSignaturesForAddress(treasuryPubkey, {
    limit: 200,
  });

  const validSigs = sigs.filter((s) => !s.err).map((s) => s.signature);
  if (validSigs.length > 0) {
    const txs = await connection.getParsedTransactions(validSigs.slice(0, 100), {
      maxSupportedTransactionVersion: 0,
    });

    for (let i = 0; i < txs.length; i++) {
      const tx = txs[i];
      if (!tx || tx.meta?.err) continue;
      const sig = validSigs[i];

      let hasClaimMemo = false;
      let recipient: string | null = null;

      for (const ix of tx.transaction.message.instructions) {
        if (ix.programId.equals(MEMO_PROGRAM_ID)) {
          if (isParsedInstruction(ix) && typeof ix.parsed === "string") {
            if (ix.parsed.includes(CLAIM_MEMO_TEXT)) hasClaimMemo = true;
          } else {
            hasClaimMemo = true;
          }
        }
        if (
          isParsedInstruction(ix) &&
          ix.program === "system" &&
          ix.parsed?.type === "transfer" &&
          ix.parsed?.info?.source === key &&
          typeof ix.parsed?.info?.destination === "string"
        ) {
          recipient = ix.parsed.info.destination;
        }
      }

      if (hasClaimMemo && recipient && !claimedMap.has(recipient)) {
        claimedMap.set(recipient, sig);
      }
    }
  }

  treasuryClaimCache = {
    fetchedAt: Date.now(),
    treasuryPubkey: key,
    claimedMap,
  };
  return claimedMap;
}

function formatTokens(amount: number): string {
  return amount.toLocaleString("en-US", {
    maximumFractionDigits: amount >= 1000 ? 0 : 2,
  });
}

export async function checkWalletEligibility(
  rawAddress: string
): Promise<EligibilityResult> {
  const cfg = getServerConfig();
  const address = rawAddress.trim();

  if (!isValidSolanaAddress(address)) {
    return {
      valid: false,
      eligible: false,
      reason: "INVALID_ADDRESS",
      address,
      balanceFormatted: null,
      holdingUsd: null,
      holdingUsdFormatted: null,
      minHoldUsd: cfg.minHoldUsd,
      message: "Enter a valid Solana wallet address (base58).",
    };
  }

  if (!cfg.tokenCA) {
    return {
      valid: true,
      eligible: false,
      reason: "NOT_CONFIGURED",
      address,
      balanceFormatted: null,
      holdingUsd: null,
      holdingUsdFormatted: null,
      minHoldUsd: cfg.minHoldUsd,
      message:
        "Token mint contract address is not configured yet. No fake balances or claims are shown.",
    };
  }

  try {
    const connection = getSolanaConnection();
    const walletPubkey = new PublicKey(address);

    // Check 1 — Live SPL / Token-2022 balance directly from Solana RPC
    const tokenAccounts = await connection.getParsedTokenAccountsByOwner(
      walletPubkey,
      { mint: cfg.tokenCA }
    );

    let uiBalance = 0;
    const ownedTokenAccountPubkeys: PublicKey[] = [];
    for (const acc of tokenAccounts.value) {
      ownedTokenAccountPubkeys.push(acc.pubkey);
      const parsed = acc.account.data.parsed as {
        info?: { tokenAmount?: { uiAmount?: number | null } };
      };
      const amt = parsed.info?.tokenAmount?.uiAmount;
      if (typeof amt === "number" && Number.isFinite(amt)) {
        uiBalance += amt;
      }
    }

    const balanceFormatted = formatTokens(uiBalance);
    const tokenPrice = await fetchTokenUsdPrice(cfg.tokenCA.toBase58());
    const holdingUsd = tokenPrice ? uiBalance * tokenPrice.priceUsd : null;
    const holdingUsdFormatted =
      holdingUsd !== null ? `$${holdingUsd.toFixed(2)}` : null;

    const treasury = getTreasuryKeypair();

    // Check 2 — Stateless Prior-Claim Check via on-chain SPL Memo "PEPE27"
    if (treasury) {
      const claimedMap = await getClaimedWalletsMap(treasury.publicKey);
      const priorSig = claimedMap.get(address);
      if (priorSig) {
        return {
          valid: true,
          eligible: false,
          reason: "ALREADY_POPPED",
          address,
          balanceFormatted,
          holdingUsd,
          holdingUsdFormatted,
          minHoldUsd: cfg.minHoldUsd,
          claimTxHash: priorSig,
          explorerTxUrl: buildSolscanTxUrl(cfg.explorerUrl, priorSig),
          message:
            "This Solana wallet has already popped its champagne bottle and received its $10 SOL reward.",
        };
      }

      // Check 3 — Stateless Anti-Wallet-Hop Check on recent incoming SPL transfers
      if (claimedMap.size > 0 && ownedTokenAccountPubkeys.length > 0) {
        const recentSigs = await connection.getSignaturesForAddress(
          ownedTokenAccountPubkeys[0],
          { limit: 25 }
        );
        const okSigs = recentSigs.filter((s) => !s.err).map((s) => s.signature);
        if (okSigs.length > 0) {
          const parsedTxs = await connection.getParsedTransactions(okSigs, {
            maxSupportedTransactionVersion: 0,
          });
          for (const tx of parsedTxs) {
            if (!tx || tx.meta?.err) continue;
            const signers = tx.transaction.message.accountKeys
              .filter((k) => k.signer)
              .map((k) => k.pubkey.toBase58());
            for (const signer of signers) {
              if (signer !== address && claimedMap.has(signer)) {
                return {
                  valid: true,
                  eligible: false,
                  reason: "TRANSFERRED_FROM_CLAIMED_WALLET",
                  address,
                  balanceFormatted,
                  holdingUsd,
                  holdingUsdFormatted,
                  minHoldUsd: cfg.minHoldUsd,
                  taintedSender: signer,
                  message:
                    "Blocked: this wallet received $PEPE27 from a wallet that already claimed its SOL reward.",
                };
              }
            }
          }
        }
      }
    }

    if (holdingUsd === null || holdingUsdFormatted === null) {
      return {
        valid: true,
        eligible: false,
        reason: "PRICE_UNAVAILABLE",
        address,
        balanceFormatted,
        holdingUsd: null,
        holdingUsdFormatted: null,
        minHoldUsd: cfg.minHoldUsd,
        message:
          "Live $PEPE27 market price is not indexed yet on DexScreener/Jupiter. Try again shortly.",
      };
    }

    if (holdingUsd < cfg.minHoldUsd) {
      const shortfallFormatted = `$${(cfg.minHoldUsd - holdingUsd).toFixed(2)}`;
      return {
        valid: true,
        eligible: false,
        reason: "NEED_MIN_HOLD_USD",
        address,
        balanceFormatted,
        holdingUsd,
        holdingUsdFormatted,
        minHoldUsd: cfg.minHoldUsd,
        shortfallFormatted,
        message: `You hold ${balanceFormatted} $PEPE27 (~${holdingUsdFormatted}). You need ${shortfallFormatted} more to reach $${cfg.minHoldUsd}+ worth.`,
      };
    }

    return {
      valid: true,
      eligible: true,
      reason: "ELIGIBLE",
      address,
      balanceFormatted,
      holdingUsd,
      holdingUsdFormatted,
      minHoldUsd: cfg.minHoldUsd,
      message: `Eligible! Live holding: ${balanceFormatted} $PEPE27 (~${holdingUsdFormatted}). Pop your bottle to claim $${cfg.rewardUsd} in SOL!`,
    };
  } catch (err) {
    return {
      valid: true,
      eligible: false,
      reason: "RPC_ERROR",
      address,
      balanceFormatted: null,
      holdingUsd: null,
      holdingUsdFormatted: null,
      minHoldUsd: cfg.minHoldUsd,
      message:
        err instanceof Error
          ? `Could not verify on-chain status: ${err.message}`
          : "Could not reach Solana RPC.",
    };
  }
}
