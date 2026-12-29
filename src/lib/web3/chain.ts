import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  isAddress,
  type Address,
  type Chain,
} from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";

/**
 * Deterministic calldata memo tag ("PEPE27") attached to every outgoing
 * $10 ETH reward transaction so Robinhood Chain itself is our zero-DB ledger.
 */
export const CLAIM_MEMO_HEX = "0x504550453237" as const;

export const ERC20_ABI = [
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "decimals",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
] as const;

export interface PublicAppConfig {
  chainId: number | null;
  tokenCA: string;
  explorerUrl: string;
  minHoldTokens: number;
  rewardUsd: number;
  buyUrl: string;
  xUrl: string;
  tgUrl: string;
  dexUrl: string;
  dryRun: boolean;
  treasuryArmed: boolean;
}

export function getServerConfig() {
  const rawChainId = process.env.NEXT_PUBLIC_ROBINHOOD_CHAIN_ID?.trim();
  const parsedChainId = rawChainId ? Number(rawChainId) : NaN;
  const chainId = Number.isInteger(parsedChainId) && parsedChainId > 0 ? parsedChainId : null;

  const tokenCA =
    process.env.NEXT_PUBLIC_PEPE27_CA?.trim() ||
    process.env.NEXT_PUBLIC_NYPEPE_CA?.trim() ||
    "";
  const rpcUrl = process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL?.trim() || "";
  const explorerUrl = (process.env.NEXT_PUBLIC_ROBINHOOD_EXPLORER_URL?.trim() || "").replace(
    /\/+$/,
    ""
  );
  const explorerApiUrl = (process.env.ROBINHOOD_EXPLORER_API_URL?.trim() || "").replace(
    /\/+$/,
    ""
  );

  const minHoldTokens = Number(process.env.CLAIM_MIN_HOLD_TOKENS || "500000") || 500000;
  const rewardUsd = Number(process.env.CLAIM_REWARD_USD || "10") || 10;
  const fallbackEth = process.env.CLAIM_ETH_FALLBACK_AMOUNT?.trim() || "0.0035";
  const maxEthCap = process.env.CLAIM_MAX_ETH_PER_POP?.trim() || "0.01";
  const dryRun = (process.env.CLAIM_DRY_RUN?.trim() || "true").toLowerCase() !== "false";

  const buyUrl = process.env.NEXT_PUBLIC_BUY_URL?.trim() || "";
  const xUrl = process.env.NEXT_PUBLIC_X_URL?.trim() || "https://x.com/Pepe2027_rh";
  const tgUrl = process.env.NEXT_PUBLIC_TELEGRAM_URL?.trim() || "";
  const dexUrl = process.env.NEXT_PUBLIC_DEXSCREENER_URL?.trim() || "";

  return {
    chainId,
    tokenCA: isAddress(tokenCA) ? (tokenCA as Address) : null,
    tokenCARaw: tokenCA,
    rpcUrl,
    explorerUrl,
    explorerApiUrl,
    minHoldTokens,
    rewardUsd,
    fallbackEth,
    maxEthCap,
    dryRun,
    buyUrl,
    xUrl,
    tgUrl,
    dexUrl,
  };
}

export function getPublicAppConfig(): PublicAppConfig {
  const cfg = getServerConfig();
  const treasury = getTreasuryAccount();
  return {
    chainId: cfg.chainId,
    tokenCA: cfg.tokenCARaw,
    explorerUrl: cfg.explorerUrl,
    minHoldTokens: cfg.minHoldTokens,
    rewardUsd: cfg.rewardUsd,
    buyUrl: cfg.buyUrl,
    xUrl: cfg.xUrl,
    tgUrl: cfg.tgUrl,
    dexUrl: cfg.dexUrl,
    dryRun: cfg.dryRun,
    treasuryArmed: !cfg.dryRun && Boolean(treasury) && Boolean(cfg.rpcUrl) && Boolean(cfg.chainId),
  };
}

export function createRobinhoodChain(
  chainId: number,
  rpcUrl: string,
  explorerUrl?: string
): Chain {
  return defineChain({
    id: chainId,
    name: "Robinhood Chain",
    nativeCurrency: {
      name: "Ether",
      symbol: "ETH",
      decimals: 18,
    },
    rpcUrls: {
      default: {
        http: [rpcUrl],
      },
    },
    blockExplorers: explorerUrl
      ? {
          default: {
            name: "Robinhood Explorer",
            url: explorerUrl,
          },
        }
      : undefined,
  });
}

export function getTreasuryAccount(): PrivateKeyAccount | null {
  const pk = process.env.TREASURY_PRIVATE_KEY?.trim();
  if (!pk) return null;
  const normalized = pk.startsWith("0x") ? pk : `0x${pk}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(normalized)) {
    return null;
  }
  try {
    return privateKeyToAccount(normalized as `0x${string}`);
  } catch {
    return null;
  }
}

export function getRobinhoodPublicClient() {
  const cfg = getServerConfig();
  if (!cfg.chainId || !cfg.rpcUrl) return null;
  const chain = createRobinhoodChain(cfg.chainId, cfg.rpcUrl, cfg.explorerUrl);
  return createPublicClient({
    chain,
    transport: http(cfg.rpcUrl),
  });
}

export function getRobinhoodWalletClient() {
  const cfg = getServerConfig();
  const account = getTreasuryAccount();
  if (!cfg.chainId || !cfg.rpcUrl || !account) return null;
  const chain = createRobinhoodChain(cfg.chainId, cfg.rpcUrl, cfg.explorerUrl);
  return {
    account,
    chain,
    walletClient: createWalletClient({
      account,
      chain,
      transport: http(cfg.rpcUrl),
    }),
  };
}
