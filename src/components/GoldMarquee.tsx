import React from "react";

const MARQUEE_PHRASE =
  "$NYPEPE  ✦  500,000+ TOKENS  ✦  POP CHAMPAGNE  ✦  $10 IN ETH  ✦  ROBINHOOD CHAIN  ✦  2027  ✦";

export function GoldMarquee() {
  const repeated = Array.from({ length: 6 }, (_, i) => (
    <span
      key={i}
      className="mx-5 shrink-0 font-fredoka text-[15px] sm:text-[17px] font-bold uppercase tracking-wider text-[#111712] whitespace-nowrap"
    >
      {MARQUEE_PHRASE}
    </span>
  ));

  return (
    <div
      aria-label="New Year Pepe highlights"
      className="relative z-30 -mt-3 -rotate-[1.5deg] scale-[1.03] overflow-hidden border-y-[3.5px] border-[#111712] bg-[#F4C844] py-3 shadow-[0_4px_0_rgba(17,23,18,0.18)]"
    >
      <div className="marquee-track">
        <div className="flex shrink-0 items-center">{repeated}</div>
        <div className="flex shrink-0 items-center" aria-hidden="true">
          {repeated}
        </div>
      </div>
    </div>
  );
}
