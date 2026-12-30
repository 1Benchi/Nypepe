import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import bs58 from "bs58";

/**
 * Deterministic SPL Memo tag attached to every outgoing $10 SOL reward transfer
 * so the Solana blockchain itself acts as our zero-database claim ledger.
 */
export const CLAIM_MEMO_TEXT = "PEPE27" as const;

export const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);

export interface PublicAppConfig {
  tokenCA: string;
  explorerUrl: string;
  minHoldTokens: number;
  rewardUsd: number;
  buyUrl: string;
  xUrl: string;
  dexUrl: string;
  dryRun: boolean;
  treasuryArmed: boolean;
}

export function isValidSolanaAddress(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed)) return false;
  try {
    const pk = new PublicKey(trimmed);
    return pk.toBase58() === trimmed;
  } catch {
    return false;
  }
}

export function getServerConfig() {
  const tokenCA =
    process.env.NEXT_PUBLIC_PEPE27_CA?.trim() ||
    process.env.NEXT_PUBLIC_NYPEPE_CA?.trim() ||
    "";

  const rpcUrl =
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
    "https://api.mainnet-beta.solana.com";

  const explorerUrl = (
    process.env.NEXT_PUBLIC_SOLANA_EXPLORER_URL?.trim() || "https://solscan.io"
  ).replace(/\/+$/, "");

  const minHoldTokens =
    Number(process.env.CLAIM_MIN_HOLD_TOKENS || "500000") || 500000;
  const rewardUsd = Number(process.env.CLAIM_REWARD_USD || "10") || 10;
  const fallbackSol = process.env.CLAIM_SOL_FALLBACK_AMOUNT?.trim() || "0.16";
  const maxSolCap = process.env.CLAIM_MAX_SOL_PER_POP?.trim() || "0.5";
  const dryRun =
    (process.env.CLAIM_DRY_RUN?.trim() || "true").toLowerCase() !== "false";

  const buyUrl = process.env.NEXT_PUBLIC_BUY_URL?.trim() || "";
  const xUrl =
    process.env.NEXT_PUBLIC_X_URL?.trim() || "https://x.com/Pepe2027_rh";
  const dexUrl = process.env.NEXT_PUBLIC_DEXSCREENER_URL?.trim() || "";

  return {
    tokenCA: isValidSolanaAddress(tokenCA) ? new PublicKey(tokenCA) : null,
    tokenCARaw: tokenCA,
    rpcUrl,
    explorerUrl,
    minHoldTokens,
    rewardUsd,
    fallbackSol,
    maxSolCap,
    dryRun,
    buyUrl,
    xUrl,
    dexUrl,
  };
}

export function getPublicAppConfig(): PublicAppConfig {
  const cfg = getServerConfig();
  const treasury = getTreasuryKeypair();
  return {
    tokenCA: cfg.tokenCARaw,
    explorerUrl: cfg.explorerUrl,
    minHoldTokens: cfg.minHoldTokens,
    rewardUsd: cfg.rewardUsd,
    buyUrl: cfg.buyUrl,
    xUrl: cfg.xUrl,
    dexUrl: cfg.dexUrl,
    dryRun: cfg.dryRun,
    treasuryArmed: !cfg.dryRun && Boolean(treasury) && Boolean(cfg.tokenCA),
  };
}

export function getSolanaConnection(): Connection {
  const cfg = getServerConfig();
  return new Connection(cfg.rpcUrl, "confirmed");
}

/**
 * Loads the Solana treasury Keypair from TREASURY_PRIVATE_KEY.
 * Accepts either a Base58 private key (Phantom / Solflare export)
 * OR a JSON byte array string ("[12,34,...]"). Never logs secrets.
 */
export function getTreasuryKeypair(): Keypair | null {
  const raw = process.env.TREASURY_PRIVATE_KEY?.trim();
  if (!raw) return null;
  try {
    if (raw.startsWith("[")) {
      const arr = JSON.parse(raw) as unknown;
      if (Array.isArray(arr) && arr.length === 64) {
        return Keypair.fromSecretKey(Uint8Array.from(arr));
      }
      return null;
    }
    const decoded = bs58.decode(raw);
    if (decoded.length === 64) {
      return Keypair.fromSecretKey(decoded);
    }
    return null;
  } catch {
    return null;
  }
}

export function buildSolscanTxUrl(explorerUrl: string, signature: string): string {
  return `${explorerUrl.replace(/\/+$/, "")}/tx/${signature}`;
}
