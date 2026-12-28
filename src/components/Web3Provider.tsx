"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  WagmiProvider,
  createConfig,
  http,
  useAccount,
  useConnect,
  useDisconnect,
} from "wagmi";
import { createConnector, injected } from "@wagmi/core";
import { mainnet } from "wagmi/chains";
import { defineChain, getAddress, type Address } from "viem";
import { Check, Copy, LogOut, QrCode, Wallet, X } from "lucide-react";

const rawChainId = process.env.NEXT_PUBLIC_ROBINHOOD_CHAIN_ID?.trim();
const parsedChainId = rawChainId ? Number(rawChainId) : NaN;
const rpcUrl = process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL?.trim();
const explorerUrl = process.env.NEXT_PUBLIC_ROBINHOOD_EXPLORER_URL?.trim();

const customRobinhoodChain =
  Number.isInteger(parsedChainId) && parsedChainId > 0 && rpcUrl
    ? defineChain({
        id: parsedChainId,
        name: "Robinhood Chain",
        nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        rpcUrls: { default: { http: [rpcUrl] } },
        blockExplorers: explorerUrl
          ? { default: { name: "Robinhood Explorer", url: explorerUrl } }
          : undefined,
      })
    : null;

const projectId =
  process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim() ||
  "3f3c3cf1cc9506d46bc595636923c671";

const activeChain = customRobinhoodChain ?? mainnet;

type WCProviderLike = {
  accounts: string[];
  chainId: number;
  connected: boolean;
  connect: () => Promise<string[]>;
  disconnect: () => Promise<void>;
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on: (event: string, listener: (...args: never[]) => void) => void;
  removeListener: (event: string, listener: (...args: never[]) => void) => void;
};

/**
 * Ultra-light lazy WalletConnect connector — imports @walletconnect/ethereum-provider
 * ONLY when a user clicks "WalletConnect QR" in the browser, keeping SSR/dev startup
 * free of MetaMask/Coinbase/Safe/Porto barrel SDK bloat.
 */
function lazyWalletConnectConnector(wcProjectId: string, chainId: number) {
  let providerInstance: WCProviderLike | null = null;

  return createConnector<WCProviderLike>((config) => ({
    id: "walletConnect",
    name: "WalletConnect",
    type: "walletConnect",
    async getProvider() {
      if (providerInstance) return providerInstance;
      const mod = await import("@walletconnect/ethereum-provider");
      const EthereumProvider = mod.default;
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : "https://nypepe.app";
      const provider = await EthereumProvider.init({
        projectId: wcProjectId,
        chains: [chainId],
        optionalChains: [1],
        showQrModal: true,
        metadata: {
          name: "New Year Pepe ($NYPEPE)",
          description:
            "Hold 500,000+ $NYPEPE on Robinhood Chain, pop your champagne bottle, and claim $10 in ETH.",
          url: origin,
          icons: [`${origin}/images/nypepe-logo.png`],
        },
      });
      providerInstance = provider as unknown as WCProviderLike;
      return providerInstance;
    },
    async connect(parameters) {
      const provider = await this.getProvider();
      const accounts = (await provider.connect()).map((a) => getAddress(a));
      const connectedChainId = Number(
        (await provider.request({ method: "eth_chainId" })) as string
      );
      provider.on("accountsChanged", this.onAccountsChanged);
      provider.on("chainChanged", this.onChainChanged);
      provider.on("disconnect", this.onDisconnect);
      if (parameters?.withCapabilities) {
        return {
          accounts: accounts.map((address) => ({
            address,
            capabilities: {},
          })),
          chainId: connectedChainId,
        } as never;
      }
      return {
        accounts: accounts as readonly Address[],
        chainId: connectedChainId,
      } as never;
    },
    async disconnect() {
      if (!providerInstance) return;
      providerInstance.removeListener("accountsChanged", this.onAccountsChanged);
      providerInstance.removeListener("chainChanged", this.onChainChanged);
      providerInstance.removeListener("disconnect", this.onDisconnect);
      await providerInstance.disconnect();
      providerInstance = null;
    },
    async getAccounts() {
      if (!providerInstance) return [];
      return (providerInstance.accounts || []).map((a) => getAddress(a));
    },
    async getChainId() {
      if (!providerInstance) return chainId;
      return Number(
        (await providerInstance.request({ method: "eth_chainId" })) as string
      );
    },
    async isAuthorized() {
      return Boolean(providerInstance?.connected && providerInstance.accounts.length > 0);
    },
    onAccountsChanged(accounts) {
      const list = (accounts as string[]) || [];
      if (list.length === 0) {
        config.emitter.emit("disconnect");
      } else {
        config.emitter.emit("change", {
          accounts: list.map((a) => getAddress(a)),
        });
      }
    },
    onChainChanged(newChainId) {
      config.emitter.emit("change", { chainId: Number(newChainId) });
    },
    onDisconnect() {
      config.emitter.emit("disconnect");
    },
  }));
}

const wagmiConfig = createConfig({
  chains: [activeChain],
  ssr: true,
  connectors: [
    injected(),
    lazyWalletConnectConnector(projectId, activeChain.id),
  ],
  transports: {
    [activeChain.id]: customRobinhoodChain && rpcUrl ? http(rpcUrl) : http(),
  },
});

interface WalletModalContextValue {
  open: () => void;
  close: () => void;
}

const WalletModalContext = createContext<WalletModalContextValue>({
  open: () => {},
  close: () => {},
});

export function useWalletModal() {
  return useContext(WalletModalContext);
}

function WalletModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending, error, reset } = useConnect();
  const { disconnect } = useDisconnect();
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const injectedConnector = connectors.find((c) => c.id === "injected");
  const wcConnector = connectors.find((c) => c.id === "walletConnect");

  const handleCopy = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Safe no-op
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#111712]/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Connect Wallet"
    >
      <div
        className="w-full max-w-[400px] rounded-[24px] border-[3.5px] border-[#111712] bg-[#FFF8E6] p-5 sm:p-6 shadow-[7px_7px_0_#111712]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/nypepe-logo.png"
              alt="New Year Pepe"
              className="h-9 w-9 rounded-[10px] border-[2.5px] border-[#111712] object-cover"
            />
            <h2 className="font-display text-2xl text-[#111712] leading-none">
              {isConnected ? "WALLET CONNECTED" : "CONNECT WALLET"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet modal"
            className="cartoon-btn flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#111712]"
          >
            <X className="h-4 w-4 stroke-[3]" />
          </button>
        </div>

        {isConnected && address ? (
          <div className="mt-5 space-y-3">
            <div className="rounded-[14px] border-[2.5px] border-[#111712] bg-white p-3 font-mono text-[13px] font-bold text-[#111712] break-all">
              {address}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopy}
                className="cartoon-btn flex h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#F4C844] hover:bg-[#E5B832] font-fredoka text-[14px] font-bold text-[#111712]"
              >
                {copied ? <Check className="h-4 w-4 stroke-[3]" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied!" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() => {
                  disconnect();
                  onClose();
                }}
                className="cartoon-btn flex h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#FDE2E1] hover:bg-[#f9c6c4] font-fredoka text-[14px] font-bold text-[#111712]"
              >
                <LogOut className="h-4 w-4" />
                Disconnect
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <p className="font-nunito text-[14px] font-bold text-[#111712]/80">
              Connect your Robinhood Chain wallet to verify 500,000+ $NYPEPE holdings and pop your champagne bottle.
            </p>

            {injectedConnector && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  reset();
                  connect(
                    { connector: injectedConnector },
                    { onSuccess: () => onClose() }
                  );
                }}
                className="cartoon-btn flex h-[50px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-[#07A843] hover:bg-[#059139] px-4 font-fredoka text-[15px] font-bold text-white"
              >
                <Wallet className="h-5 w-5" />
                Browser Wallet (MetaMask / Rabby / Robinhood)
              </button>
            )}

            {wcConnector && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  reset();
                  connect(
                    { connector: wcConnector },
                    { onSuccess: () => onClose() }
                  );
                  onClose();
                }}
                className="cartoon-btn flex h-[50px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-[#F4C844] hover:bg-[#E5B832] px-4 font-fredoka text-[15px] font-bold text-[#111712]"
              >
                <QrCode className="h-5 w-5" />
                WalletConnect QR
              </button>
            )}

            {error && (
              <p className="rounded-[12px] border-2 border-[#111712] bg-[#FDE2E1] p-2.5 font-nunito text-[13px] font-bold text-[#8A1C1C]">
                {error.message}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function Web3Provider({ children }: { children: React.ReactNode }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const modalValue = useMemo(
    () => ({
      open: () => setModalOpen(true),
      close: () => setModalOpen(false),
    }),
    []
  );

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <WalletModalContext.Provider value={modalValue}>
          {children}
          <WalletModal
            isOpen={modalOpen}
            onClose={() => setModalOpen(false)}
          />
        </WalletModalContext.Provider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
