export interface TokenUsdPrice {
  priceUsd: number;
  source: "dexscreener" | "jupiter";
}

interface DexScreenerPair {
  chainId?: string;
  priceUsd?: string;
  liquidity?: { usd?: number };
}

interface DexScreenerResponse {
  pairs?: DexScreenerPair[] | null;
}

interface JupiterPriceResponse {
  data?: Record<string, { price?: string | number } | undefined>;
}

async function fetchFromDexScreener(
  mintAddress: string
): Promise<TokenUsdPrice | null> {
  try {
    const res = await fetch(
      `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(mintAddress)}`,
      {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as DexScreenerResponse;
    const pairs = Array.isArray(json.pairs) ? json.pairs : [];

    const solPairs = pairs
      .filter((p) => p.chainId === "solana")
      .map((p) => ({
        priceUsd: Number(p.priceUsd),
        liquidityUsd: Number(p.liquidity?.usd ?? 0),
      }))
      .filter((p) => Number.isFinite(p.priceUsd) && p.priceUsd > 0);

    if (solPairs.length === 0) return null;

    solPairs.sort((a, b) => b.liquidityUsd - a.liquidityUsd);
    return { priceUsd: solPairs[0].priceUsd, source: "dexscreener" };
  } catch {
    return null;
  }
}

async function fetchFromJupiter(
  mintAddress: string
): Promise<TokenUsdPrice | null> {
  try {
    const res = await fetch(
      `https://api.jup.ag/price/v2?ids=${encodeURIComponent(mintAddress)}`,
      {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as JupiterPriceResponse;
    const raw = json.data?.[mintAddress]?.price;
    const priceUsd = Number(raw);
    if (!Number.isFinite(priceUsd) || priceUsd <= 0) return null;
    return { priceUsd, source: "jupiter" };
  } catch {
    return null;
  }
}

/**
 * Fetches live Solana token USD price from DexScreener (highest liquidity pool)
 * with Jupiter Price API v2 fallback. Returns null if unindexed (zero fake prices).
 */
export async function fetchTokenUsdPrice(
  mintAddress: string
): Promise<TokenUsdPrice | null> {
  const dex = await fetchFromDexScreener(mintAddress);
  if (dex) return dex;
  return fetchFromJupiter(mintAddress);
}
