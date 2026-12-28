"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import {
  DEFAULT_PFP_CONFIG,
  PARTY_HAT_COLORWAYS,
  PFP_ACCESSORIES,
  PFP_BACKGROUNDS,
  PFP_EYES,
  PFP_HEADWEAR,
  PFP_OUTFITS,
  randomizePfpConfig,
  renderPepePfp,
  type PfpConfig,
} from "@/lib/pfp/nypepe-pfp-engine";

function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 font-fredoka text-[12px] font-bold uppercase tracking-wider text-[#111712]">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = opt === value;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              className={`rounded-full border-[2.5px] px-3 py-1 font-fredoka text-[12.5px] sm:text-[13px] font-bold transition-all ${
                active
                  ? "border-[#111712] bg-[#BCEFD0] text-[#111712] shadow-[0_2px_0_#111712]"
                  : "border-[#111712]/70 bg-white text-[#111712] hover:border-[#111712] hover:bg-[#FFF3D1]"
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PepePfpMaker() {
  const [config, setConfig] = useState<PfpConfig>(DEFAULT_PFP_CONFIG);
  const [editingBadge, setEditingBadge] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [rendering, setRendering] = useState(true);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    setRendering(true);
    renderPepePfp(canvas, config, { applyCircleClip: false })
      .then(() => {
        if (active) setRendering(false);
      })
      .catch(() => {
        if (active) setRendering(false);
      });
    return () => {
      active = false;
    };
  }, [config]);

  const handleRandomize = () => {
    setConfig((prev) => randomizePfpConfig(prev));
  };

  const handleDownload = async () => {
    setExporting(true);
    try {
      const exportCanvas = document.createElement("canvas");
      await renderPepePfp(exportCanvas, config, {
        applyCircleClip: config.circleFrame,
      });
      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob((b) => resolve(b), "image/png")
      );
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nypepe-${config.badgeNumber || "2027"}${config.circleFrame ? "-circle" : ""}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setExporting(false);
    }
  };

  const shareText = encodeURIComponent(
    `Just created my PEPE #${config.badgeNumber || "2027"} for 2027 on Robinhood Chain!\n\nHold 500,000+ $NYPEPE, pop your champagne bottle & earn $10 in ETH from creator fees! 🍾🐸\n\n$NYPEPE #RobinhoodChain`
  );
  const shareUrl = `https://twitter.com/intent/tweet?text=${shareText}`;

  return (
    <section id="pfp-maker" className="mx-auto my-10 max-w-[960px] px-4">
      <div className="rounded-[26px] border-[3.5px] border-[#111712] bg-[#FFF9EB] p-5 sm:p-8 shadow-[7px_7px_0_#111712]">
        <div className="text-center mb-6">
          <h2 className="font-display text-3xl sm:text-4xl text-[#111712] tracking-wide">
            PEPE PFP MAKER 🎉
          </h2>
          <p className="mt-1 font-nunito text-[15px] sm:text-[16.5px] font-bold text-[#111712]/80">
            Customize &amp; download your New Year Pepe profile picture!
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left Column: Live Canvas Preview + Quick Actions */}
          <div className="md:col-span-5 flex flex-col items-center">
            <div className="relative w-full max-w-[330px] pb-4">
              <div
                className={`relative aspect-square w-full overflow-hidden border-[3.5px] border-[#111712] bg-[#FFF8E6] shadow-[0_5px_0_#111712] transition-all duration-200 ${
                  config.circleFrame ? "rounded-full" : "rounded-[20px]"
                }`}
              >
                <canvas
                  ref={previewCanvasRef}
                  className="h-full w-full block"
                  aria-label="Customized New Year Pepe PFP preview"
                />
                {rendering && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#FFF8E6]/40 font-fredoka text-xs font-bold text-[#111712]">
                    Rendering...
                  </div>
                )}
              </div>

              {/* Overlapping Editable Badge Pill */}
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 z-10">
                {editingBadge ? (
                  <input
                    type="text"
                    maxLength={4}
                    autoFocus
                    value={config.badgeNumber}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        badgeNumber: e.target.value.replace(/[^0-9]/g, ""),
                      }))
                    }
                    onBlur={() => setEditingBadge(false)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setEditingBadge(false);
                    }}
                    className="w-[128px] rounded-full border-[2.5px] border-[#111712] bg-white px-3 py-1 text-center font-fredoka text-[14px] font-bold text-[#111712] shadow-[0_3px_0_#111712] focus:outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingBadge(true)}
                    title="Click to edit number"
                    className="rounded-full border-[2.5px] border-[#111712] bg-white px-4 py-1 font-fredoka text-[14px] font-bold text-[#111712] shadow-[0_3px_0_#111712] whitespace-nowrap hover:bg-[#FFF3D1]"
                  >
                    PEPE #{config.badgeNumber || "2027"}
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 w-full max-w-[330px] space-y-2.5">
              <button
                type="button"
                onClick={handleRandomize}
                className="cartoon-btn flex h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#F4C844] hover:bg-[#E5B832] font-fredoka text-[15px] font-bold uppercase text-[#111712]"
              >
                🎲 RANDOMIZE
              </button>

              <button
                type="button"
                onClick={handleDownload}
                disabled={exporting}
                className="cartoon-btn flex h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#07A843] hover:bg-[#059139] font-fredoka text-[15px] font-bold uppercase text-white"
              >
                {exporting ? "EXPORTING..." : "DOWNLOAD PFP"}
                <Download className="h-4 w-4 stroke-[2.75]" />
              </button>

              {/* Square / Circle Frame Toggle */}
              <div className="flex items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.circleFrame}
                  onClick={() =>
                    setConfig((p) => ({ ...p, circleFrame: !p.circleFrame }))
                  }
                  className={`relative h-[26px] w-[48px] rounded-full border-[2.5px] border-[#111712] transition-colors ${
                    config.circleFrame ? "bg-[#07A843]" : "bg-[#E2DAC3]"
                  }`}
                >
                  <span
                    className={`absolute top-[2px] h-[17px] w-[17px] rounded-full border-2 border-[#111712] bg-white transition-transform ${
                      config.circleFrame ? "left-[23px]" : "left-[2px]"
                    }`}
                  />
                </button>
                <span className="font-fredoka text-[13.5px] font-bold text-[#111712]">
                  Square / Circle frame
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Trait Selector Chips + HD Download & Share */}
          <div className="md:col-span-7 text-left space-y-3.5">
            <h3 className="font-display text-[22px] text-[#111712] tracking-wide">
              CUSTOMIZE YOUR PEPE
            </h3>

            <ChipGroup
              label="BACKGROUND"
              options={PFP_BACKGROUNDS}
              value={config.background}
              onChange={(background) => setConfig((p) => ({ ...p, background }))}
            />

            <ChipGroup
              label="HEADWEAR"
              options={PFP_HEADWEAR}
              value={config.headwear}
              onChange={(headwear) => setConfig((p) => ({ ...p, headwear }))}
            />

            {config.headwear === "Party Hat" && (
              <div className="rounded-[14px] border-2 border-dashed border-[#111712]/35 bg-[#FFF3D1]/60 p-2.5">
                <ChipGroup
                  label="PARTY HAT COLORWAY"
                  options={PARTY_HAT_COLORWAYS}
                  value={config.partyHatColorway}
                  onChange={(partyHatColorway) =>
                    setConfig((p) => ({ ...p, partyHatColorway }))
                  }
                />
              </div>
            )}

            <ChipGroup
              label="EYES"
              options={PFP_EYES}
              value={config.eyes}
              onChange={(eyes) => setConfig((p) => ({ ...p, eyes }))}
            />

            <ChipGroup
              label="OUTFIT"
              options={PFP_OUTFITS}
              value={config.outfit}
              onChange={(outfit) => setConfig((p) => ({ ...p, outfit }))}
            />

            <ChipGroup
              label="ACCESSORIES"
              options={PFP_ACCESSORIES}
              value={config.accessory}
              onChange={(accessory) => setConfig((p) => ({ ...p, accessory }))}
            />

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                onClick={handleDownload}
                disabled={exporting}
                className="cartoon-btn flex h-[48px] w-full items-center justify-center rounded-full bg-[#07A843] hover:bg-[#059139] font-fredoka text-[15px] sm:text-[16px] font-bold uppercase tracking-wide text-white"
              >
                {exporting
                  ? "GENERATING 1200×1200 PNG..."
                  : "GENERATE & DOWNLOAD HIGH-RES PFP"}
              </button>

              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cartoon-btn flex h-[48px] w-full items-center justify-center rounded-full bg-[#F4C844] hover:bg-[#E5B832] font-fredoka text-[15px] sm:text-[16px] font-bold uppercase tracking-wide text-[#111712]"
              >
                SHARE TO X / TWITTER
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
