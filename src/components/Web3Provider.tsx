"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import bs58 from "bs58";
import { Check, Copy, ExternalLink, LogOut, Wallet, X } from "lucide-react";

interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  publicKey?: { toBase58: () => string } | null;
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{
    publicKey: { toBase58: () => string };
  }>;
  disconnect: () => Promise<void>;
  signMessage?: (
    message: Uint8Array,
    display?: string
  ) => Promise<{ signature: Uint8Array } | Uint8Array>;
}

declare global {
  interface Window {
    phantom?: { solana?: InjectedSolanaProvider };
    solflare?: InjectedSolanaProvider;
    backpack?: { solana?: InjectedSolanaProvider };
    solana?: InjectedSolanaProvider;
  }
}

interface SolanaWalletContextValue {
  address: string | null;
  isConnected: boolean;
  walletName: string | null;
  signMessage: (message: string) => Promise<string>;
  disconnect: () => Promise<void>;
  open: () => void;
  close: () => void;
}

const SolanaWalletContext = createContext<SolanaWalletContextValue>({
  address: null,
  isConnected: false,
  walletName: null,
  signMessage: async () => {
    throw new Error("Wallet not connected.");
  },
  disconnect: async () => {},
  open: () => {},
  close: () => {},
});

export function useSolanaWallet() {
  return useContext(SolanaWalletContext);
}

export function useWalletModal() {
  const ctx = useContext(SolanaWalletContext);
  return { open: ctx.open, close: ctx.close };
}

function getInjectedProvider(
  id: "phantom" | "solflare" | "backpack"
): InjectedSolanaProvider | null {
  if (typeof window === "undefined") return null;
  if (id === "phantom") {
    return window.phantom?.solana || (window.solana?.isPhantom ? window.solana : null);
  }
  if (id === "solflare") {
    return window.solflare || (window.solana?.isSolflare ? window.solana : null);
  }
  return window.backpack?.solana || (window.solana?.isBackpack ? window.solana : null);
}

const WALLET_OPTIONS: Array<{
  id: "phantom" | "solflare" | "backpack";
  label: string;
  installUrl: string;
  color: string;
}> = [
  {
    id: "phantom",
    label: "Phantom Wallet",
    installUrl: "https://phantom.app/",
    color: "bg-[#AB9FF2] hover:bg-[#998ce9] text-[#111712]",
  },
  {
    id: "solflare",
    label: "Solflare Wallet",
    installUrl: "https://solflare.com/",
    color: "bg-[#F4C844] hover:bg-[#E5B832] text-[#111712]",
  },
  {
    id: "backpack",
    label: "Backpack Wallet",
    installUrl: "https://backpack.app/",
    color: "bg-[#07A843] hover:bg-[#059139] text-white",
  },
];

function WalletModal({
  isOpen,
  onClose,
  address,
  walletName,
  connecting,
  error,
  onConnect,
  onDisconnect,
}: {
  isOpen: boolean;
  onClose: () => void;
  address: string | null;
  walletName: string | null;
  connecting: boolean;
  error: string | null;
  onConnect: (id: "phantom" | "solflare" | "backpack") => Promise<void>;
  onDisconnect: () => Promise<void>;
}) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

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
      aria-label="Connect Solana Wallet"
    >
      <div
        className="w-full max-w-[400px] rounded-[24px] border-[3.5px] border-[#111712] bg-[#FFF8E6] p-5 sm:p-6 shadow-[7px_7px_0_#111712]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/nypepe-logo.png"
              alt="PEPE 2027"
              className="h-9 w-9 rounded-[10px] border-[2.5px] border-[#111712] object-cover"
            />
            <h2 className="font-display text-2xl text-[#111712] leading-none">
              {address ? "WALLET CONNECTED" : "CONNECT SOLANA"}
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

        {address ? (
          <div className="mt-5 space-y-3">
            {walletName && (
              <p className="font-fredoka text-[12.5px] font-bold uppercase tracking-wide text-[#07A843]">
                Connected via {walletName}
              </p>
            )}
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
                onClick={async () => {
                  await onDisconnect();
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
              Connect your Solana wallet to verify $50+ worth of $PEPE27 holdings and pop your champagne bottle for $10 in SOL.
            </p>

            {WALLET_OPTIONS.map((w) => {
              const detected = Boolean(getInjectedProvider(w.id));
              return (
                <button
                  key={w.id}
                  type="button"
                  disabled={connecting}
                  onClick={() => void onConnect(w.id)}
                  className={`cartoon-btn flex h-[50px] w-full items-center justify-between rounded-[14px] px-4 font-fredoka text-[15px] font-bold ${w.color}`}
                >
                  <span className="flex items-center gap-2.5">
                    <Wallet className="h-5 w-5" />
                    {w.label}
                  </span>
                  {detected ? (
                    <span className="rounded-full border-2 border-[#111712] bg-white/90 px-2 py-0.5 text-[11px] font-bold uppercase text-[#111712]">
                      Detected
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[12px] font-bold opacity-85">
                      Install
                      <ExternalLink className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              );
            })}

            {error && (
              <p className="rounded-[12px] border-2 border-[#111712] bg-[#FDE2E1] p-2.5 font-nunito text-[13px] font-bold text-[#8A1C1C]">
                {error}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function Web3Provider({ children }: { children: React.ReactNode }) {
  const [provider, setProvider] = useState<InjectedSolanaProvider | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [walletName, setWalletName] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = useCallback(
    async (id: "phantom" | "solflare" | "backpack") => {
      setError(null);
      const found = getInjectedProvider(id);
      const meta = WALLET_OPTIONS.find((w) => w.id === id);

      if (!found) {
        if (meta && typeof window !== "undefined") {
          window.open(meta.installUrl, "_blank", "noopener,noreferrer");
        }
        setError(
          `${meta?.label || "Wallet"} extension not detected in this browser. Install it or open this page inside the wallet's mobile browser.`
        );
        return;
      }

      setConnecting(true);
      try {
        const res = await found.connect();
        const pk = res.publicKey?.toBase58() || found.publicKey?.toBase58();
        if (!pk) {
          throw new Error("Could not read Solana public key from wallet.");
        }
        setProvider(found);
        setAddress(pk);
        setWalletName(meta?.label || "Solana Wallet");
        setModalOpen(false);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Wallet connection cancelled."
        );
      } finally {
        setConnecting(false);
      }
    },
    []
  );

  const handleDisconnect = useCallback(async () => {
    try {
      await provider?.disconnect();
    } catch {
      // Safe no-op
    }
    setProvider(null);
    setAddress(null);
    setWalletName(null);
  }, [provider]);

  const handleSignMessage = useCallback(
    async (message: string): Promise<string> => {
      if (!provider || !provider.signMessage) {
        throw new Error(
          "Connected wallet does not support message signing. Please use Phantom, Solflare, or Backpack."
        );
      }
      const bytes = new TextEncoder().encode(message);
      const result = await provider.signMessage(bytes, "utf8");
      const sigBytes =
        result instanceof Uint8Array ? result : result.signature;
      return bs58.encode(sigBytes);
    },
    [provider]
  );

  const value = useMemo<SolanaWalletContextValue>(
    () => ({
      address,
      isConnected: Boolean(address),
      walletName,
      signMessage: handleSignMessage,
      disconnect: handleDisconnect,
      open: () => {
        setError(null);
        setModalOpen(true);
      },
      close: () => setModalOpen(false),
    }),
    [address, walletName, handleSignMessage, handleDisconnect]
  );

  return (
    <SolanaWalletContext.Provider value={value}>
      {children}
      <WalletModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        address={address}
        walletName={walletName}
        connecting={connecting}
        error={error}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
      />
    </SolanaWalletContext.Provider>
  );
}
