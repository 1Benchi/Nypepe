import { formatUnits, isAddress, type Address } from "viem";
import {
  CLAIM_MEMO_HEX,
  ERC20_ABI,
  getRobinhoodPublicClient,
  getServerConfig,
  getTreasuryAccount,
} from "@/lib/web3/chain";

export type EligibilityReason =
  | "ELIGIBLE"
  | "NEED_500K"
  | "ALREADY_POPPED"
  | "TRANSFERRED_FROM_CLAIMED_WALLET"
  | "PREVIEW_MODE"
  | "INVALID_ADDRESS"
  | "RPC_ERROR";

export interface EligibilityResult {
  valid: boolean;
  eligible: boolean;
  reason: EligibilityReason;
  previewMode: boolean;
  address: string;
  balanceFormatted: string | null;
  minHoldTokens: number;
  shortfallFormatted?: string;
  claimTxHash?: string;
  explorerTxUrl?: string;
  taintedSender?: string;
  message: string;
}

interface BlockscoutTx {
  hash?: string;
  from?: string;
  to?: string;
  input?: string;
  isError?: string;
}

interface BlockscoutResponse {
  status?: string;
  result?: BlockscoutTx[] | string;
}

async function fetchBlockscoutList(
  apiUrl: string,
  params: Record<string, string>
): Promise<BlockscoutTx[]> {
  const url = new URL(apiUrl);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url.toString(), {
    signal: AbortSignal.timeout(7000),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Blockscout API returned ${res.status}`);
  }
  const data = (await res.json()) as BlockscoutResponse;
  return Array.isArray(data.result) ? data.result : [];
}

function formatTokenAmount(raw: bigint, decimals: number): string {
  const full = formatUnits(raw, decimals);
  const num = Number(full);
  if (!Number.isFinite(num)) return full;
  return num.toLocaleString("en-US", {
    maximumFractionDigits: num >= 1000 ? 0 : 2,
  });
}

export async function checkWalletEligibility(
  rawAddress: string
): Promise<EligibilityResult> {
  const cfg = getServerConfig();
  const address = rawAddress.trim();

  if (!isAddress(address)) {
    return {
      valid: false,
      eligible: false,
      reason: "INVALID_ADDRESS",
      previewMode: false,
      address,
      balanceFormatted: null,
      minHoldTokens: cfg.minHoldTokens,
      message: "Enter a valid 0x Robinhood Chain wallet address.",
    };
  }

  const normalizedAddr = address.toLowerCase();
  const publicClient = getRobinhoodPublicClient();

  if (!publicClient || !cfg.tokenCA) {
    return {
      valid: true,
      eligible: false,
      reason: "PREVIEW_MODE",
      previewMode: true,
      address,
      balanceFormatted: null,
      minHoldTokens: cfg.minHoldTokens,
      message:
        "Token contract & Robinhood Chain RPC are not configured yet. No fake balances or claims are shown.",
    };
  }

  try {
    // Check 1 — Live ERC-20 balance directly from Robinhood Chain RPC
    const [decimals, rawBalance] = await Promise.all([
      publicClient.readContract({
        address: cfg.tokenCA as Address,
        abi: ERC20_ABI,
        functionName: "decimals",
      }),
      publicClient.readContract({
        address: cfg.tokenCA as Address,
        abi: ERC20_ABI,
        functionName: "balanceOf",
        args: [address as Address],
      }),
    ]);

    const dec = Number(decimals);
    const balanceFormatted = formatTokenAmount(rawBalance, dec);
    const requiredRaw = BigInt(cfg.minHoldTokens) * 10n ** BigInt(dec);

    // If Explorer API isn't configured, we still report the real live RPC balance
    // while refusing to bypass stateless double-claim protection.
    if (!cfg.explorerApiUrl) {
      return {
        valid: true,
        eligible: false,
        reason: "PREVIEW_MODE",
        previewMode: true,
        address,
        balanceFormatted,
        minHoldTokens: cfg.minHoldTokens,
        message: `Live balance: ${balanceFormatted} $PEPE27. Blockscout Explorer API URL is not configured yet for stateless prior-claim verification.`,
      };
    }

    const treasury = getTreasuryAccount();
    const treasuryAddrLower = treasury?.address.toLowerCase() || "";

    // Check 2 — Stateless Prior-Claim Check (via Blockscout Explorer REST API)
    const walletTxs = await fetchBlockscoutList(cfg.explorerApiUrl, {
      module: "account",
      action: "txlist",
      address,
      sort: "desc",
    });

    const priorClaimTx = walletTxs.find((tx) => {
      if (tx.isError && tx.isError !== "0") return false;
      const toLower = tx.to?.toLowerCase();
      if (toLower !== normalizedAddr) return false;
      const fromMatches =
        Boolean(treasuryAddrLower) && tx.from?.toLowerCase() === treasuryAddrLower;
      const memoMatches =
        tx.input?.toLowerCase().startsWith(CLAIM_MEMO_HEX) ?? false;
      return fromMatches || memoMatches;
    });

    if (priorClaimTx?.hash) {
      const explorerTxUrl = cfg.explorerUrl
        ? `${cfg.explorerUrl}/tx/${priorClaimTx.hash}`
        : undefined;
      return {
        valid: true,
        eligible: false,
        reason: "ALREADY_POPPED",
        previewMode: false,
        address,
        balanceFormatted,
        minHoldTokens: cfg.minHoldTokens,
        claimTxHash: priorClaimTx.hash,
        explorerTxUrl,
        message:
          "This wallet has already popped its champagne bottle and received its $10 ETH reward.",
      };
    }

    // Check 3 — Stateless Anti-Wallet-Hop Check (via Blockscout token transfers + treasury payout history)
    if (treasuryAddrLower) {
      const [incomingTokenTxs, treasuryPayoutTxs] = await Promise.all([
        fetchBlockscoutList(cfg.explorerApiUrl, {
          module: "account",
          action: "tokentx",
          contractaddress: cfg.tokenCA,
          address,
          sort: "desc",
        }),
        fetchBlockscoutList(cfg.explorerApiUrl, {
          module: "account",
          action: "txlist",
          address: treasury!.address,
          sort: "desc",
        }),
      ]);

      const claimedWallets = new Set<string>();
      for (const tx of treasuryPayoutTxs) {
        if (tx.isError && tx.isError !== "0") continue;
        if (
          tx.from?.toLowerCase() === treasuryAddrLower &&
          tx.to &&
          (tx.input?.toLowerCase().startsWith(CLAIM_MEMO_HEX) ?? false)
        ) {
          claimedWallets.add(tx.to.toLowerCase());
        }
      }

      const taintedTransfer = incomingTokenTxs.find((tx) => {
        if (tx.to?.toLowerCase() !== normalizedAddr) return false;
        const sender = tx.from?.toLowerCase();
        return Boolean(sender && claimedWallets.has(sender));
      });

      if (taintedTransfer?.from) {
        return {
          valid: true,
          eligible: false,
          reason: "TRANSFERRED_FROM_CLAIMED_WALLET",
          previewMode: false,
          address,
          balanceFormatted,
          minHoldTokens: cfg.minHoldTokens,
          taintedSender: taintedTransfer.from,
          message:
            "Blocked: this wallet received $PEPE27 directly from a wallet that already claimed its reward.",
        };
      }
    }

    if (rawBalance < requiredRaw) {
      const shortfallFormatted = formatTokenAmount(requiredRaw - rawBalance, dec);
      return {
        valid: true,
        eligible: false,
        reason: "NEED_500K",
        previewMode: false,
        address,
        balanceFormatted,
        minHoldTokens: cfg.minHoldTokens,
        shortfallFormatted,
        message: `You hold ${balanceFormatted} $PEPE27. You need ${shortfallFormatted} more to reach ${cfg.minHoldTokens.toLocaleString("en-US")}.`,
      };
    }

    return {
      valid: true,
      eligible: true,
      reason: "ELIGIBLE",
      previewMode: false,
      address,
      balanceFormatted,
      minHoldTokens: cfg.minHoldTokens,
      message: `Eligible! Live balance: ${balanceFormatted} $PEPE27. Pop your bottle to claim $${cfg.rewardUsd} in ETH!`,
    };
  } catch (err) {
    return {
      valid: true,
      eligible: false,
      reason: "RPC_ERROR",
      previewMode: false,
      address,
      balanceFormatted: null,
      minHoldTokens: cfg.minHoldTokens,
      message:
        err instanceof Error
          ? `Could not verify on-chain status: ${err.message}`
          : "Could not reach Robinhood Chain RPC / Blockscout API.",
    };
  }
}
