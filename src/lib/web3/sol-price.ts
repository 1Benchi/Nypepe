import { LAMPORTS_PER_SOL } from "@solana/web3.js";

export interface SolRewardQuote {
  lamports: number;
  solFormatted: string;
  solUsdPrice: number | null;
  priceSource: "coinbase" | "coingecko" | "env_fallback";
}

async function fetchCoinbaseSolPrice(): Promise<number | null> {
  try {
    const res = await fetch("https://api.coinbase.com/v2/prices/SOL-USD/spot", {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { amount?: string } };
    const price = Number(json.data?.amount);
    return Number.isFinite(price) && price > 0 ? price : null;
  } catch {
    return null;
  }
}

async function fetchCoinGeckoSolPrice(): Promise<number | null> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd",
      {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { solana?: { usd?: number } };
    const price = Number(json.solana?.usd);
    return Number.isFinite(price) && price > 0 ? price : null;
  } catch {
    return null;
  }
}

export async function computeRewardSolLamports(
  rewardUsd: number,
  fallbackSol: string,
  maxSolCap: string
): Promise<SolRewardQuote> {
  const maxCapNum = Number(maxSolCap);
  const maxCapLamports = Math.max(
    1,
    Math.floor((Number.isFinite(maxCapNum) && maxCapNum > 0 ? maxCapNum : 0.5) * LAMPORTS_PER_SOL)
  );

  let price = await fetchCoinbaseSolPrice();
  let priceSource: SolRewardQuote["priceSource"] = "coinbase";

  if (!price) {
    price = await fetchCoinGeckoSolPrice();
    priceSource = "coingecko";
  }

  let lamports: number;
  if (price && price > 0) {
    lamports = Math.floor((rewardUsd / price) * LAMPORTS_PER_SOL);
  } else {
    priceSource = "env_fallback";
    const fb = Number(fallbackSol);
    lamports = Math.floor(
      (Number.isFinite(fb) && fb > 0 ? fb : 0.16) * LAMPORTS_PER_SOL
    );
  }

  if (lamports > maxCapLamports) {
    lamports = maxCapLamports;
  }
  if (lamports <= 0) {
    lamports = 1;
  }

  return {
    lamports,
    solFormatted: (lamports / LAMPORTS_PER_SOL).toFixed(4),
    solUsdPrice: price,
    priceSource,
  };
}
