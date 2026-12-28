"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

function formatShortCA(ca: string): string {
  if (!ca) return "Launching Soon";
  if (ca.length <= 16) return ca;
  return `${ca.slice(0, 6)}...${ca.slice(-6)}`;
}

const HERO_COPY =
  "2027 is almost here and Pepe is bringing the champagne to Robinhood Chain. Hold 500,000+ $NYPEPE, pop your bottle, and earn rewards in ETH from creator fees.";

export function HeroSection() {
  const tokenCA = process.env.NEXT_PUBLIC_NYPEPE_CA?.trim() || "";
  const buyUrl = process.env.NEXT_PUBLIC_BUY_URL?.trim() || "#pop";
  const isExternalBuy = buyUrl.startsWith("http");

  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!tokenCA) return;
    try {
      await navigator.clipboard.writeText(tokenCA);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored safely
    }
  };

  return (
    <section
      id="toast"
      className="hero-sunburst relative -mt-[70px] sm:-mt-[76px] pt-[88px] sm:pt-[104px] pb-12 sm:pb-16 px-4 overflow-x-clip"
    >
      {/* === DESKTOP (lg+) 2-Column Composition === */}
      <div className="hidden lg:grid lg:grid-cols-12 lg:items-center max-w-[1100px] mx-auto gap-4 relative z-10">
        {/* Left Column */}
        <div className="lg:col-span-5 flex flex-col items-start pl-2">
          <h1 className="hero-title-outlined -rotate-[3deg] text-[clamp(3.6rem,6.5vw,5.6rem)] leading-[0.92] select-none">
            <span className="block text-[#FFF9EA]">NEW</span>
            <span className="block text-[#FFF9EA]">YEAR</span>
            <span className="block text-[#F4C844]">PEPE!</span>
          </h1>

          <p className="hero-sub-outlined mt-6 max-w-[440px] text-[19px] xl:text-[20px] leading-[1.35]">
            {HERO_COPY}
          </p>
        </div>

        {/* Right Column — Natively Transparent Pepe Pop Artwork */}
        <div className="lg:col-span-7 flex justify-end items-end -mb-10">
          <img
            src="/images/hero-nypepe-pop.png"
            alt="New Year Pepe popping a 2027 champagne bottle for $10 ETH"
            className="animate-pepe-float w-full max-w-[540px] object-contain drop-shadow-[0_10px_0_rgba(17,23,18,0.22)] select-none"
          />
        </div>
      </div>

      {/* === MOBILE & TABLET (< lg) Vertical Poster Choreography === */}
      <div className="lg:hidden flex flex-col items-center text-center max-w-[480px] mx-auto relative z-10 pt-2">
        <h1 className="hero-title-outlined -rotate-[1.5deg] text-[2.85rem] sm:text-[3.7rem] leading-[0.93] select-none">
          <span className="block text-[#FFF9EA]">NEW YEAR</span>
          <span className="block text-[#F4C844]">PEPE!</span>
        </h1>

        <p className="hero-sub-outlined mt-3.5 max-w-[355px] sm:max-w-[410px] text-[15.5px] sm:text-[17.5px] leading-[1.34]">
          {HERO_COPY}
        </p>

        <img
          src="/images/hero-nypepe-pop.png"
          alt="New Year Pepe popping champagne"
          className="animate-pepe-float w-[86%] max-w-[310px] sm:max-w-[375px] mx-auto mt-2 -mb-3 relative z-10 object-contain drop-shadow-[0_8px_0_rgba(17,23,18,0.22)] select-none"
        />
      </div>

      {/* === HERO BOTTOM BUTTERCREAM ACTION BAR === */}
      <div className="relative z-20 mx-auto max-w-[980px] rounded-[22px] border-[3.5px] border-[#111712] bg-[#FFF8E6] p-3 sm:p-4 shadow-[0_6px_0_#111712]">
        <div className="flex flex-col md:flex-row md:items-center gap-2.5 md:gap-3">
          {/* Row 1 (Mobile) / Left (Desktop): CA Pill + COPY */}
          <div className="flex flex-1 h-[46px] md:h-[50px] items-center justify-between gap-2 rounded-full border-[2.5px] border-[#111712] bg-white pl-4 pr-1.5">
            <span className="font-mono text-[13px] sm:text-[14.5px] font-bold text-[#111712] truncate">
              CA: {formatShortCA(tokenCA)}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              disabled={!tokenCA}
              className="cartoon-btn inline-flex h-[34px] shrink-0 items-center gap-1 rounded-full bg-[#F4C844] hover:bg-[#E5B832] px-3.5 font-fredoka text-[12.5px] font-bold uppercase text-[#111712]"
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

          {/* Row 2 (Mobile grid-cols-2) / Middle & Right (Desktop) */}
          <div className="grid grid-cols-2 md:flex items-center gap-2.5 md:gap-3 shrink-0">
            <a
              href="#pop"
              className="cartoon-btn flex h-[46px] md:h-[50px] items-center justify-center rounded-full bg-[#07A843] hover:bg-[#059139] px-3 sm:px-6 font-fredoka text-[13.5px] sm:text-[15.5px] font-bold uppercase tracking-wide text-white whitespace-nowrap"
            >
              POP MY BOTTLE
            </a>
            <a
              href={buyUrl}
              target={isExternalBuy ? "_blank" : undefined}
              rel={isExternalBuy ? "noopener noreferrer" : undefined}
              className="cartoon-btn flex h-[46px] md:h-[50px] items-center justify-center rounded-full bg-[#F4C844] hover:bg-[#E5B832] px-3 sm:px-6 font-fredoka text-[13.5px] sm:text-[15.5px] font-bold uppercase tracking-wide text-[#111712] whitespace-nowrap"
            >
              BUY $NYPEPE
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
