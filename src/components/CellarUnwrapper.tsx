"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { isAddress } from "viem";
import { useAccount, useSignMessage } from "wagmi";
import { playChampagnePopSound } from "@/lib/audio/champagne-sound";
import { useWalletModal } from "@/components/Web3Provider";
import type { EligibilityResult } from "@/lib/web3/eligibility";

const ChampagneCrate3D = dynamic(() => import("@/components/ChampagneCrate3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[235px] sm:h-[285px] w-full items-center justify-center rounded-2xl border-[2.5px] border-dashed border-[#111712]/30 bg-[#FFF3D1]/60 font-fredoka text-sm font-bold text-[#111712]/70">
      Loading 3D champagne crate...
    </div>
  ),
});

interface ClaimOutcome {
  status: string;
  message: string;
  txHash?: string;
  explorerUrl?: string;
  ethSent?: string;
}

function fireChampagneConfetti() {
  confetti({
    particleCount: 95,
    spread: 76,
    origin: { y: 0.58 },
    colors: ["#F4C844", "#07A843", "#FFF9EB", "#E84B3C", "#20B84C"],
    zIndex: 100,
  });
}

export function CellarUnwrapper() {
  const { address: connectedAddress, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { open: openWalletModal } = useWalletModal();

  const [walletInput, setWalletInput] = useState("");
  const [checking, setChecking] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [eligibility, setEligibility] = useState<EligibilityResult | null>(null);
  const [claimOutcome, setClaimOutcome] = useState<ClaimOutcome | null>(null);
  const [popTrigger, setPopTrigger] = useState(0);

  // Auto-fill input when wallet connects
  useEffect(() => {
    if (isConnected && connectedAddress) {
      setWalletInput(connectedAddress);
    }
  }, [isConnected, connectedAddress]);

  const trimmedInput = walletInput.trim();
  const isExactWalletConnected = Boolean(
    isConnected &&
      connectedAddress &&
      isAddress(trimmedInput) &&
      connectedAddress.toLowerCase() === trimmedInput.toLowerCase()
  );

  const runEligibilityCheck = useCallback(async (addr: string) => {
    const trimmed = addr.trim();
    if (!isAddress(trimmed)) {
      setEligibility(null);
      return null;
    }
    setChecking(true);
    try {
      const res = await fetch("/api/pop/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: trimmed }),
      });
      const data = (await res.json()) as EligibilityResult;
      setEligibility(data);
      return data;
    } catch {
      const fallback: EligibilityResult = {
        valid: true,
        eligible: false,
        reason: "RPC_ERROR",
        previewMode: false,
        address: trimmed,
        balanceFormatted: null,
        minHoldTokens: 500000,
        message: "Could not reach eligibility API. Please try again.",
      };
      setEligibility(fallback);
      return fallback;
    } finally {
      setChecking(false);
    }
  }, []);

  // Debounced live check when typing or pasting a valid 42-char address
  useEffect(() => {
    if (!isAddress(trimmedInput)) {
      setEligibility(null);
      setClaimOutcome(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void runEligibilityCheck(trimmedInput);
    }, 380);
    return () => window.clearTimeout(timer);
  }, [trimmedInput, runEligibilityCheck]);

  const triggerVisualPop = () => {
    setPopTrigger((n) => n + 1);
    playChampagnePopSound();
    fireChampagneConfetti();
  };

  const handlePopAction = async () => {
    setClaimOutcome(null);

    if (!trimmedInput) {
      openWalletModal();
      return;
    }

    if (!isAddress(trimmedInput)) {
      setClaimOutcome({
        status: "INVALID_ADDRESS",
        message: "Please enter a valid 0x Robinhood Chain wallet address.",
      });
      return;
    }

    setClaiming(true);
    try {
      const result = await runEligibilityCheck(trimmedInput);
      if (!result) return;

      if (!result.eligible) {
        setClaimOutcome({
          status: result.reason,
          message: result.message,
          txHash: result.claimTxHash,
          explorerUrl: result.explorerTxUrl,
        });
        return;
      }

      // Enforce that the exact eligible wallet must be connected to sign & receive rewards
      const exactMatch = Boolean(
        isConnected &&
          connectedAddress &&
          connectedAddress.toLowerCase() === trimmedInput.toLowerCase()
      );
      if (!exactMatch) {
        setClaimOutcome({
          status: "CONNECT_TO_SIGN",
          message:
            "This wallet is eligible! You must connect this exact wallet to sign and receive your $10 ETH reward.",
        });
        openWalletModal();
        return;
      }

      // Perform gasless EIP-191 signature + stateless payout
      const nonceRes = await fetch("/api/pop/nonce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: trimmedInput }),
      });
      if (!nonceRes.ok) {
        setClaimOutcome({
          status: "NONCE_ERROR",
          message: "Could not generate claim challenge. Please try again.",
        });
        return;
      }
      const challenge = (await nonceRes.json()) as {
        message: string;
        payload: {
          address: string;
          issuedAt: number;
          expiresAt: number;
          nonce: string;
        };
        hmac: string;
      };

      const signature = await signMessageAsync({ message: challenge.message });

      const claimRes = await fetch("/api/pop/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: trimmedInput,
          payload: challenge.payload,
          hmac: challenge.hmac,
          signature,
        }),
      });
      const claimData = (await claimRes.json()) as ClaimOutcome;
      setClaimOutcome(claimData);
      if (claimData.status === "POPPED") {
        triggerVisualPop();
      }
    } catch (err) {
      setClaimOutcome({
        status: "CLAIM_CANCELLED",
        message:
          err instanceof Error
            ? err.message
            : "Signature cancelled or claim interrupted.",
      });
    } finally {
      setClaiming(false);
    }
  };

  const needsWalletConnection = Boolean(
    eligibility?.eligible && !isExactWalletConnected
  );

  const statusTone = (() => {
    const r = claimOutcome?.status || eligibility?.reason;
    if (r === "POPPED") return "green";
    if (r === "ELIGIBLE" && !needsWalletConnection) return "green";
    if (r === "ALREADY_POPPED" || r === "TRANSFERRED_FROM_CLAIMED_WALLET") return "red";
    if (needsWalletConnection || r === "CONNECT_TO_SIGN" || r === "TREASURY_NOT_ARMED") {
      return "gold";
    }
    return "neutral";
  })();

  const statusBadgeText = (() => {
    if (claimOutcome?.status === "POPPED") return "POPPED! $10 ETH SENT";
    if (claimOutcome?.status === "TREASURY_NOT_ARMED") return "CLAIMS PAUSED";
    if (needsWalletConnection || claimOutcome?.status === "CONNECT_TO_SIGN") {
      return "CONNECT WALLET TO CLAIM";
    }
    if (!eligibility) return null;
    switch (eligibility.reason) {
      case "ELIGIBLE":
        return "ELIGIBLE";
      case "NEED_500K":
        return "NEED 500K+";
      case "ALREADY_POPPED":
        return "ALREADY POPPED";
      case "TRANSFERRED_FROM_CLAIMED_WALLET":
        return "TRANSFERRED FROM CLAIMED WALLET";
      case "PREVIEW_MODE":
        return "NOT CONFIGURED";
      default:
        return "CHECK STATUS";
    }
  })();

  const statusMessage = (() => {
    if (claimOutcome?.message) return claimOutcome.message;
    if (needsWalletConnection) {
      return "This wallet is eligible! You must connect this exact wallet to sign and receive your $10 ETH reward.";
    }
    return eligibility?.message || "";
  })();

  return (
    <section id="pop" className="bg-[#FBF3DF] pt-14 pb-10 px-4">
      <div className="mx-auto max-w-[780px] rounded-[26px] border-[3.5px] border-[#111712] bg-[#FFF9EB] p-5 sm:p-9 text-center shadow-[7px_7px_0_#111712]">
        <h2 className="font-display text-3xl sm:text-4xl text-[#111712] tracking-wide">
          Pop the crate to claim your ETH
        </h2>

        {/* Interactive 3D WebGL Wooden Crate & Champagne Bottle */}
        <div className="my-4">
          <ChampagneCrate3D
            isEligible={Boolean(eligibility?.eligible && isExactWalletConnected)}
            popTrigger={popTrigger}
            onBottleClick={handlePopAction}
          />
        </div>

        {/* 3 Crisp Outlined Info Pills */}
        <div className="mb-4 flex flex-wrap justify-center gap-2">
          {["500,000+ $NYPEPE", "$10 IN ETH", "CREATOR FEES"].map((pill) => (
            <span
              key={pill}
              className="rounded-full border-[2.5px] border-[#111712] bg-white px-3.5 py-1 font-fredoka text-[12px] sm:text-[13px] font-bold uppercase tracking-wide text-[#111712] shadow-[0_2px_0_#111712]"
            >
              {pill}
            </span>
          ))}
        </div>

        {/* Wallet Input */}
        <div className="relative">
          <input
            type="text"
            value={walletInput}
            onChange={(e) => setWalletInput(e.target.value)}
            placeholder="Enter Robinhood Wallet Address (0x...)"
            aria-label="Robinhood Wallet Address"
            className="h-[50px] w-full rounded-[14px] border-[2.5px] border-[#111712] bg-white px-4 font-mono text-[14px] sm:text-[15.5px] font-semibold text-[#111712] placeholder:text-[#111712]/45 focus:outline-none focus:ring-4 focus:ring-[#F4C844]/60"
          />
          {checking && (
            <Loader2 className="absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-[#07A843]" />
          )}
        </div>

        {/* Primary Emerald CTA Button */}
        <button
          type="button"
          onClick={handlePopAction}
          disabled={claiming}
          className="cartoon-btn mt-3.5 flex h-[54px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#07A843] hover:bg-[#059139] font-fredoka text-[17px] sm:text-[19px] font-bold uppercase tracking-wide text-white"
        >
          {claiming ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              VERIFYING & POPPING...
            </>
          ) : (
            "POP CHAMPAGNE NOW!"
          )}
        </button>

        <p className="mt-3.5 font-fredoka text-[12.5px] sm:text-[13.5px] font-semibold text-[#111712]/80">
          ★ 1 Claim per eligible Robinhood wallet · Must hold 500K+ $NYPEPE ★
        </p>

        {/* Live On-Chain Status Drawer */}
        <AnimatePresence mode="wait">
          {(eligibility || claimOutcome) && (
            <motion.div
              key={`${claimOutcome?.status || eligibility?.reason}-${eligibility?.address || "none"}-${isExactWalletConnected}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className={`mt-5 rounded-[18px] border-[2.5px] border-[#111712] p-4 text-left shadow-[0_3px_0_#111712] ${
                statusTone === "green"
                  ? "bg-[#D9F8E3]"
                  : statusTone === "red"
                    ? "bg-[#FDE2E1]"
                    : statusTone === "gold"
                      ? "bg-[#FFF3C4]"
                      : "bg-white"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {statusTone === "green" ? (
                    <CheckCircle2 className="h-5 w-5 text-[#07A843] shrink-0" />
                  ) : statusTone === "red" ? (
                    <ShieldAlert className="h-5 w-5 text-[#C92A2A] shrink-0" />
                  ) : statusTone === "gold" ? (
                    <Wallet className="h-5 w-5 text-[#B47D00] shrink-0" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-[#111712] shrink-0" />
                  )}
                  {statusBadgeText && (
                    <span className="rounded-full border-2 border-[#111712] bg-white px-2.5 py-0.5 font-fredoka text-[11.5px] font-bold uppercase text-[#111712]">
                      {statusBadgeText}
                    </span>
                  )}
                </div>

                {eligibility?.balanceFormatted !== null &&
                  eligibility?.balanceFormatted !== undefined && (
                    <span className="font-mono text-[12.5px] font-bold text-[#111712]">
                      Balance: {eligibility.balanceFormatted} $NYPEPE
                    </span>
                  )}
              </div>

              <p className="mt-2 font-nunito text-[14.5px] font-bold text-[#111712]">
                {statusMessage}
              </p>

              {(needsWalletConnection || claimOutcome?.status === "CONNECT_TO_SIGN") && (
                <button
                  type="button"
                  onClick={openWalletModal}
                  className="cartoon-btn mt-3 inline-flex h-[42px] items-center justify-center gap-2 rounded-full bg-[#F4C844] hover:bg-[#E5B832] px-5 font-fredoka text-[13.5px] font-bold uppercase text-[#111712]"
                >
                  <Wallet className="h-4 w-4" />
                  Connect This Wallet
                </button>
              )}

              {(claimOutcome?.txHash || eligibility?.claimTxHash) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[12px] font-bold text-[#111712]/80">
                    TX:{" "}
                    {(claimOutcome?.txHash || eligibility?.claimTxHash || "").slice(0, 10)}
                    ...
                    {(claimOutcome?.txHash || eligibility?.claimTxHash || "").slice(-8)}
                  </span>
                  {(claimOutcome?.explorerUrl || eligibility?.explorerTxUrl) && (
                    <a
                      href={claimOutcome?.explorerUrl || eligibility?.explorerTxUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border-2 border-[#111712] bg-[#F4C844] px-2.5 py-0.5 font-fredoka text-[12px] font-bold text-[#111712] hover:bg-[#E5B832]"
                    >
                      View on Blockscout
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
