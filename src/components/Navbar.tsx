"use client";

import React, { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { useAccount } from "wagmi";
import { useWalletModal } from "@/components/Web3Provider";

function truncateAddress(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

const NAV_LINKS = [
  { label: "Toast", href: "#toast" },
  { label: "Pop", href: "#pop" },
  { label: "Steps", href: "#steps" },
  { label: "PFP Maker", href: "#pfp-maker" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { address, isConnected } = useAccount();
  const { open } = useWalletModal();

  const handleConnect = () => {
    setMobileOpen(false);
    void open();
  };

  // Lock body scroll while full-screen mobile menu is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  return (
    <>
      <header className="sticky top-3 z-50 mx-auto w-full max-w-[1080px] px-3">
        <nav
          aria-label="Primary navigation"
          className="flex h-[58px] sm:h-[64px] items-center justify-between rounded-full border-[3.5px] border-[#111712] bg-[#FFF8E6] px-3 sm:px-6 shadow-[0_5px_0_#111712]"
        >
          {/* Left: Brand Avatar + Outlined Green Wordmark */}
          <a
            href="#toast"
            className="flex items-center gap-2 sm:gap-2.5 shrink-0 focus:outline-none"
          >
            <span className="h-[36px] w-[36px] sm:h-[38px] sm:w-[38px] overflow-hidden rounded-[10px] border-[2.5px] border-[#111712] bg-[#A1DB9B] shrink-0">
              <img
                src="/images/nypepe-logo.png"
                alt="New Year Pepe logo"
                className="h-full w-full object-cover"
              />
            </span>
            <span className="brand-wordmark-green text-[22px] sm:text-[26px] leading-none tracking-wide">
              NYPEPE
            </span>
          </a>

          {/* Center: Desktop 4 Links separated by dots */}
          <div className="hidden md:flex items-center gap-3 font-fredoka text-[16px] font-bold text-[#111712]">
            {NAV_LINKS.map((item, idx) => (
              <React.Fragment key={item.href}>
                <a
                  href={item.href}
                  className="transition-colors hover:text-[#07A843] px-1 py-1"
                >
                  {item.label}
                </a>
                {idx < NAV_LINKS.length - 1 && (
                  <span className="text-[#111712]/60 select-none" aria-hidden="true">
                    ·
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Right: Gold Connect Wallet pill (+ mobile menu trigger) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleConnect}
              className="cartoon-btn rounded-full bg-[#F4C844] hover:bg-[#E5B832] px-3.5 sm:px-5 h-[38px] sm:h-[42px] font-fredoka text-[13.5px] sm:text-[15px] font-bold text-[#111712] whitespace-nowrap"
            >
              <span className="sm:hidden">
                {isConnected && address ? truncateAddress(address) : "Connect"}
              </span>
              <span className="hidden sm:inline">
                {isConnected && address ? truncateAddress(address) : "Connect Wallet"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              className="md:hidden cartoon-btn flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[#FFF9EB] text-[#111712]"
            >
              {mobileOpen ? (
                <X className="h-5 w-5 stroke-[2.75]" />
              ) : (
                <Menu className="h-5 w-5 stroke-[2.75]" />
              )}
            </button>
          </div>
        </nav>
      </header>

      {/* Full-Screen Mobile Menu Page View */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          className="fixed inset-0 z-[70] flex flex-col justify-between bg-[#FFF8E6] p-5 overflow-y-auto md:hidden"
        >
          {/* Top Header Bar */}
          <div className="flex items-center justify-between">
            <a
              href="#toast"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 shrink-0 focus:outline-none"
            >
              <span className="h-[42px] w-[42px] overflow-hidden rounded-[12px] border-[3px] border-[#111712] bg-[#A1DB9B] shadow-[0_3px_0_#111712] shrink-0">
                <img
                  src="/images/nypepe-logo.png"
                  alt="New Year Pepe logo"
                  className="h-full w-full object-cover"
                />
              </span>
              <span className="brand-wordmark-green text-[28px] leading-none tracking-wide">
                NYPEPE
              </span>
            </a>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="cartoon-btn flex h-[42px] w-[42px] items-center justify-center rounded-full bg-[#FFF9EB] text-[#111712]"
            >
              <X className="h-5 w-5 stroke-[3]" />
            </button>
          </div>

          {/* Centered Vertical Stack of Links */}
          <div className="my-8 flex flex-col gap-4 w-full max-w-[380px] mx-auto">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex h-[62px] w-full items-center justify-center rounded-[18px] border-[3px] border-[#111712] bg-[#FFF9EB] font-display text-2xl tracking-wide text-[#111712] shadow-[0_4px_0_#111712] transition-colors hover:bg-[#F4C844] active:translate-y-[2px] active:shadow-[0_2px_0_#111712]"
              >
                {item.label}
              </a>
            ))}
          </div>

          {/* Bottom Wallet Button & Tag */}
          <div className="flex flex-col items-center gap-3 w-full max-w-[380px] mx-auto pb-2">
            <button
              type="button"
              onClick={handleConnect}
              className="cartoon-btn flex h-[54px] w-full items-center justify-center rounded-full bg-[#F4C844] hover:bg-[#E5B832] font-fredoka text-[17px] font-bold text-[#111712]"
            >
              {isConnected && address ? truncateAddress(address) : "Connect Wallet"}
            </button>
            <p className="font-fredoka text-[13px] font-bold uppercase tracking-widest text-[#111712]/70">
              $NYPEPE · Robinhood Chain
            </p>
          </div>
        </div>
      )}
    </>
  );
}
