"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

function formatShortCA(ca: string): string {
  if (!ca) return "Launching Soon";
  if (ca.length <= 16) return ca;
  return `${ca.slice(0, 6)}...${ca.slice(-6)}`;
}

export function Footer() {
  const tokenCA =
    process.env.NEXT_PUBLIC_PEPE27_CA?.trim() ||
    process.env.NEXT_PUBLIC_NYPEPE_CA?.trim() ||
    "";
  const xUrl = process.env.NEXT_PUBLIC_X_URL?.trim() || "https://x.com/Pepe2027_rh";
  const dexUrl = process.env.NEXT_PUBLIC_DEXSCREENER_URL?.trim() || "#";

  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!tokenCA) return;
    try {
      await navigator.clipboard.writeText(tokenCA);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Safe no-op
    }
  };

  const socials = [
    {
      label: "X / TWITTER",
      href: xUrl,
      icon: "/images/x-logo.svg",
      alt: "X logo",
    },
    {
      label: "DEXSCREENER",
      href: dexUrl,
      icon: "/images/dexscreener-logo.png",
      alt: "DEX Screener logo",
    },
  ];

  return (
    <div className="bg-[#FBF3DF] pt-10 px-2 sm:px-4">
      <footer className="footer-sunburst relative overflow-hidden rounded-t-[36px] sm:rounded-t-[48px] border-t-[4px] border-x-[4px] border-[#111712] py-12 sm:py-14 px-4 text-center">
        {/* Glossy top specular glass sheen */}
        <div
          aria-hidden="true"
          className="footer-gloss-arc pointer-events-none absolute -top-10 left-1/2 h-[190px] w-[118%] -translate-x-1/2 rounded-[100%]"
        />
        {/* Subtle bottom inner glass highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#063817]/35 to-transparent"
        />

        <div className="relative z-10 mx-auto flex max-w-[820px] flex-col items-center">
          <div className="footer-wordmark-gold text-[clamp(3.2rem,8.5vw,5.4rem)] leading-none select-none drop-shadow-[0_6px_0_rgba(17,23,18,0.28)]">
            $PEPE27
          </div>

          <p className="hero-sub-outlined mt-3 text-[15px] sm:text-[18px] uppercase tracking-widest">
            PEPE 2027 &nbsp;✦&nbsp; ROBINHOOD CHAIN
          </p>

          {/* Glossy Centered Cream CA + COPY Pill */}
          <div className="glossy-pill mt-6 flex h-[50px] w-full max-w-[430px] items-center justify-between gap-2 rounded-full border-[3px] border-[#111712] bg-[#FFF8E6]/95 pl-5 pr-1.5 backdrop-blur-sm">
            <span className="relative z-10 font-mono text-[13px] sm:text-[14.5px] font-bold text-[#111712] truncate">
              CA: {formatShortCA(tokenCA)}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              disabled={!tokenCA}
              className="cartoon-btn relative z-10 inline-flex h-[34px] shrink-0 items-center gap-1 rounded-full bg-[#F4C844] hover:bg-[#E5B832] px-3.5 font-fredoka text-[12.5px] font-bold uppercase text-[#111712]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                  COPIED!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 stroke-[2.75]" />
                  COPY
                </>
              )}
            </button>
          </div>

          {/* Glossy Social Pills — X and DexScreener Only (No Telegram) */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5">
            {socials.map((item) => {
              const ext = item.href.startsWith("http");
              return (
                <a
                  key={item.label}
                  href={item.href}
                  target={ext ? "_blank" : undefined}
                  rel={ext ? "noopener noreferrer" : undefined}
                  className="cartoon-btn glossy-pill inline-flex items-center gap-2.5 rounded-full bg-[#FFF8E6]/95 hover:bg-[#F4C844] px-5 py-2.5 font-fredoka text-[14px] font-bold text-[#111712] whitespace-nowrap"
                >
                  <img
                    src={item.icon}
                    alt={item.alt}
                    className={`relative z-10 h-5 w-5 shrink-0 object-contain ${
                      item.icon.endsWith(".png") ? "rounded-[5px]" : ""
                    }`}
                  />
                  <span className="relative z-10">{item.label}</span>
                </a>
              );
            })}
          </div>

          <p className="mt-8 rounded-full border-2 border-[#111712]/40 bg-[#0A2916]/45 px-4 py-1.5 font-nunito text-[12.5px] sm:text-[13.5px] font-bold text-white drop-shadow-[0_1px_0_rgba(17,23,18,0.85)] backdrop-blur-xs">
            © 2027 $PEPE27 on Robinhood Chain. Not financial advice. Memecoin entertainment only. Pop responsibly.
          </p>
        </div>
      </footer>
    </div>
  );
}
