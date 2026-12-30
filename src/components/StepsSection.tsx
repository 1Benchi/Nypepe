import React from "react";

const STEPS = [
  {
    num: "01",
    title: "Buy $50+ Worth",
    body: "Get $50+ worth of $PEPE27 on Solana (Pump.fun / DEX).",
    tiltClass: "md:-rotate-[2deg]",
  },
  {
    num: "02",
    title: "Connect Wallet",
    body: "Connect your Solana wallet to verify holdings.",
    tiltClass: "md:rotate-0",
  },
  {
    num: "03",
    title: "Claim $10 SOL",
    body: "Pop your champagne and claim $10 SOL creator rewards!",
    tiltClass: "md:rotate-[2deg]",
  },
];

function StarburstSeal({ num }: { num: string }) {
  return (
    <div className="relative mx-auto mb-3.5 flex h-[62px] w-[62px] items-center justify-center">
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full drop-shadow-[0_3px_0_#111712]"
        aria-hidden="true"
      >
        <polygon
          points="50,3 61,21 82,16 80,38 97,50 80,62 82,84 61,79 50,97 39,79 18,84 20,62 3,50 20,38 18,16 39,21"
          fill="#F4C844"
          stroke="#111712"
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
      </svg>
      <span className="absolute font-display text-[21px] leading-none text-[#111712]">
        {num}
      </span>
    </div>
  );
}

export function StepsSection() {
  return (
    <section id="steps" className="bg-[#FBF3DF] py-10 px-4">
      <div className="mx-auto max-w-[960px]">
        <h2 className="mb-8 text-center font-display text-3xl sm:text-4xl text-[#111712] tracking-wide">
          3 STEPS TO TOAST
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {STEPS.map((step) => (
            <div
              key={step.num}
              className={`${step.tiltClass} rounded-[20px] border-[3.5px] border-[#111712] bg-[#FFF9EB] p-6 text-center shadow-[5px_5px_0_#111712] transition-transform duration-150 hover:scale-[1.02]`}
            >
              <StarburstSeal num={step.num} />
              <h3 className="font-display text-[24px] text-[#111712] leading-tight">
                {step.title}
              </h3>
              <p className="mt-2 font-nunito text-[15px] font-bold text-[#111712]/80 leading-snug">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
