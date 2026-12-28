import { formatEther, parseEther } from "viem";

export interface EthRewardQuote {
  ethWei: bigint;
  ethFormatted: string;
  ethUsdPrice: number | null;
  priceSource: "coinbase" | "coingecko" | "env_fallback";
}

async function fetchCoinbaseEthPrice(): Promise<number | null> {
  try {
    const res = await fetch("https://api.coinbase.com/v2/prices/ETH-USD/spot", {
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

async function fetchCoinGeckoEthPrice(): Promise<number | null> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd",
      {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { ethereum?: { usd?: number } };
    const price = Number(json.ethereum?.usd);
    return Number.isFinite(price) && price > 0 ? price : null;
  } catch {
    return null;
  }
}

export async function computeRewardEthWei(
  rewardUsd: number,
  fallbackEth: string,
  maxEthCap: string
): Promise<EthRewardQuote> {
  const maxCapWei = parseEther(maxEthCap);

  let price = await fetchCoinbaseEthPrice();
  let priceSource: EthRewardQuote["priceSource"] = "coinbase";

  if (!price) {
    price = await fetchCoinGeckoEthPrice();
    priceSource = "coingecko";
  }

  let ethWei: bigint;
  if (price && price > 0) {
    const rawEth = (rewardUsd / price).toFixed(10);
    ethWei = parseEther(rawEth);
  } else {
    priceSource = "env_fallback";
    ethWei = parseEther(fallbackEth);
  }

  if (ethWei > maxCapWei) {
    ethWei = maxCapWei;
  }

  return {
    ethWei,
    ethFormatted: Number(formatEther(ethWei)).toFixed(6),
    ethUsdPrice: price,
    priceSource,
  };
}
