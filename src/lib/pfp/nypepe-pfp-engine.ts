"use client";

import { applyOuterBgMask, computeOuterBgMask } from "@/lib/canvas/strip-outer-bg";

export type PfpBackground =
  | "Green Burst"
  | "Gold Confetti"
  | "Party Red"
  | "Retro Blue"
  | "Acid Lime";

export type PfpHeadwear =
  | "Party Hat"
  | "Top Hat"
  | "Crown"
  | "Beanie"
  | "None";

export type PartyHatColorway =
  | "Gold & Black"
  | "Emerald & Gold"
  | "Crimson & Gold"
  | "Royal Blue"
  | "Pure Gold";

export type PfpEyes =
  | "Cool Shades"
  | "2027 Glasses"
  | "Laser Eyes"
  | "Standard";

export type PfpOutfit = "Tuxedo" | "Party Suit" | "Gold Bow Tie";

export type PfpAccessory = "Party Horn" | "Confetti" | "None";

export interface PfpConfig {
  background: PfpBackground;
  headwear: PfpHeadwear;
  partyHatColorway: PartyHatColorway;
  eyes: PfpEyes;
  outfit: PfpOutfit;
  accessory: PfpAccessory;
  circleFrame: boolean;
  badgeNumber: string;
}

export const PFP_SIZE = 1200;
export const PFP_BACKGROUNDS: PfpBackground[] = [
  "Green Burst",
  "Gold Confetti",
  "Party Red",
  "Retro Blue",
  "Acid Lime",
];
export const PFP_HEADWEAR: PfpHeadwear[] = [
  "Party Hat",
  "Top Hat",
  "Crown",
  "Beanie",
  "None",
];
export const PARTY_HAT_COLORWAYS: PartyHatColorway[] = [
  "Gold & Black",
  "Emerald & Gold",
  "Crimson & Gold",
  "Royal Blue",
  "Pure Gold",
];
export const PFP_EYES: PfpEyes[] = [
  "Cool Shades",
  "2027 Glasses",
  "Laser Eyes",
  "Standard",
];
export const PFP_OUTFITS: PfpOutfit[] = [
  "Tuxedo",
  "Party Suit",
  "Gold Bow Tie",
];
export const PFP_ACCESSORIES: PfpAccessory[] = [
  "Party Horn",
  "Confetti",
  "None",
];

export const DEFAULT_PFP_CONFIG: PfpConfig = {
  background: "Gold Confetti",
  headwear: "Party Hat",
  partyHatColorway: "Gold & Black",
  eyes: "Cool Shades",
  outfit: "Tuxedo",
  accessory: "Confetti",
  circleFrame: false,
  badgeNumber: "2027",
};

interface CachedBaseAsset {
  size: number;
  baseData: ImageData;
  bgMask: Uint8Array;
}

let cachedAssetPromise: Promise<CachedBaseAsset> | null = null;
let scratchCanvas: HTMLCanvasElement | null = null;

function getScratchCanvas(size: number): HTMLCanvasElement {
  if (!scratchCanvas) {
    scratchCanvas = document.createElement("canvas");
  }
  if (scratchCanvas.width !== size || scratchCanvas.height !== size) {
    scratchCanvas.width = size;
    scratchCanvas.height = size;
  }
  return scratchCanvas;
}

function loadBaseAsset(imgUrl = "/images/nypepe-logo.png"): Promise<CachedBaseAsset> {
  if (cachedAssetPromise) return cachedAssetPromise;

  cachedAssetPromise = new Promise<CachedBaseAsset>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = PFP_SIZE;
      c.height = PFP_SIZE;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        reject(new Error("Could not initialize 2D canvas context"));
        return;
      }
      ctx.drawImage(img, 0, 0, PFP_SIZE, PFP_SIZE);
      const baseData = ctx.getImageData(0, 0, PFP_SIZE, PFP_SIZE);
      const bgMask = computeOuterBgMask(baseData, 46);
      resolve({ size: PFP_SIZE, baseData, bgMask });
    };
    img.onerror = () => {
      cachedAssetPromise = null;
      reject(new Error(`Failed to load ${imgUrl}`));
    };
    img.src = imgUrl;
  });

  return cachedAssetPromise;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawSunburst(
  ctx: CanvasRenderingContext2D,
  size: number,
  colorA: string,
  colorB: string,
  centerX = 0.5,
  centerY = 0.48,
  rays = 18
) {
  const cx = size * centerX;
  const cy = size * centerY;
  const radius = size * 1.15;
  const step = (Math.PI * 2) / (rays * 2);

  for (let i = 0; i < rays * 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, i * step, (i + 1) * step + 0.004);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fill();
  }
}

function drawConfettiLayer(
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  count: number,
  ribbons: number,
  foregroundOnly = false
) {
  const rand = seededRand(seed);
  const colors = ["#F4C844", "#07A843", "#E84B3C", "#2F9BFF", "#FF8FD1", "#FF9A2F"];

  // Curling cartoon ribbons
  for (let i = 0; i < ribbons; i++) {
    const x = rand() * size;
    const y = foregroundOnly
      ? (rand() < 0.5 ? rand() * 0.3 : 0.72 + rand() * 0.25) * size
      : rand() * size;
    const angle = rand() * Math.PI * 2;
    const len = size * (0.075 + rand() * 0.06);
    const col = colors[Math.floor(rand() * colors.length)];

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.bezierCurveTo(-len * 0.2, -size * 0.032, len * 0.2, size * 0.032, len * 0.5, 0);
    ctx.lineCap = "round";
    ctx.lineWidth = size * 0.022;
    ctx.strokeStyle = "#111712";
    ctx.stroke();
    ctx.lineWidth = size * 0.013;
    ctx.strokeStyle = col;
    ctx.stroke();
    ctx.restore();
  }

  // Confetti rectangles
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    if (foregroundOnly && x > size * 0.22 && x < size * 0.78 && y > size * 0.25 && y < size * 0.82) {
      continue;
    }
    const w = size * (0.018 + rand() * 0.022);
    const h = size * (0.011 + rand() * 0.013);
    const col = colors[Math.floor(rand() * colors.length)];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = col;
    ctx.strokeStyle = "#111712";
    ctx.lineWidth = size * 0.004;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Cartoon 4-point gold stars
  const starCount = foregroundOnly ? 10 : 12;
  for (let i = 0; i < starCount; i++) {
    const x = (0.06 + rand() * 0.88) * size;
    const y = (0.06 + rand() * 0.88) * size;
    if (foregroundOnly && x > size * 0.26 && x < size * 0.74 && y > size * 0.3 && y < size * 0.78) {
      continue;
    }
    drawFourPointStar(ctx, x, y, size * (0.018 + rand() * 0.018), "#F4C844", "#111712", size * 0.0045);
  }
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke: string,
  lineWidth: number
) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.34;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = "round";
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBackground(ctx: CanvasRenderingContext2D, size: number, bg: PfpBackground) {
  switch (bg) {
    case "Green Burst":
      drawSunburst(ctx, size, "#09B447", "#048A32", 0.5, 0.5, 16);
      drawFourPointStar(ctx, size * 0.14, size * 0.18, size * 0.032, "#F4C844", "#111712", 5);
      drawFourPointStar(ctx, size * 0.85, size * 0.2, size * 0.036, "#F4C844", "#111712", 5);
      drawFourPointStar(ctx, size * 0.12, size * 0.54, size * 0.024, "#FFF8E6", "#111712", 4);
      break;
    case "Gold Confetti": {
      const grad = ctx.createRadialGradient(
        size * 0.5,
        size * 0.45,
        size * 0.1,
        size * 0.5,
        size * 0.5,
        size * 0.72
      );
      grad.addColorStop(0, "#FFFDF4");
      grad.addColorStop(1, "#F7E9C4");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      drawConfettiLayer(ctx, size, 2027, 46, 14, false);
      break;
    }
    case "Party Red":
      drawSunburst(ctx, size, "#E43F3F", "#B51E28", 0.5, 0.5, 16);
      drawFourPointStar(ctx, size * 0.16, size * 0.2, size * 0.03, "#F4C844", "#111712", 5);
      drawFourPointStar(ctx, size * 0.86, size * 0.28, size * 0.026, "#F4C844", "#111712", 5);
      break;
    case "Retro Blue":
      drawSunburst(ctx, size, "#31A6FF", "#167AD8", 0.5, 0.48, 16);
      drawFourPointStar(ctx, size * 0.82, size * 0.16, size * 0.035, "#FFF9EB", "#111712", 5);
      drawFourPointStar(ctx, size * 0.15, size * 0.3, size * 0.026, "#F4C844", "#111712", 4.5);
      break;
    case "Acid Lime":
      drawSunburst(ctx, size, "#D4F72C", "#AEE014", 0.5, 0.52, 18);
      drawFourPointStar(ctx, size * 0.14, size * 0.24, size * 0.03, "#111712", "#FFF9EB", 4);
      drawFourPointStar(ctx, size * 0.85, size * 0.19, size * 0.032, "#FFF9EB", "#111712", 5);
      break;
  }
}

const HAT_COLOR_MAP: Record<
  PartyHatColorway,
  { gold: [number, number, number]; stripe: [number, number, number] }
> = {
  "Gold & Black": { gold: [244, 200, 68], stripe: [34, 34, 39] },
  "Emerald & Gold": { gold: [244, 200, 68], stripe: [10, 128, 56] },
  "Crimson & Gold": { gold: [244, 200, 68], stripe: [192, 34, 42] },
  "Royal Blue": { gold: [244, 200, 68], stripe: [26, 78, 182] },
  "Pure Gold": { gold: [250, 212, 82], stripe: [212, 152, 22] },
};

/**
 * Smooth quadratic boundary below the party hat cone on nypepe-logo.png.
 * Anything above this curve inside x < 0.50*S && y < 0.365*S belongs to the party hat.
 */
function hatCutLineY(xNorm: number): number {
  // Smooth arch connecting left head edge (0.255, 0.365) -> brow crest (0.37, 0.285) -> right hat edge (0.48, 0.242)
  const t = Math.max(0, Math.min(1, (xNorm - 0.245) / (0.49 - 0.245)));
  const y0 = 0.365;
  const y1 = 0.285;
  const y2 = 0.244;
  return (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * y1 + t * t * y2;
}

function processCharacterLayer(
  asset: CachedBaseAsset,
  config: PfpConfig
): HTMLCanvasElement {
  const { size, baseData, bgMask } = asset;
  const cloned = new ImageData(new Uint8ClampedArray(baseData.data), size, size);
  const data = cloned.data;

  applyOuterBgMask(cloned, bgMask, 46);

  const hatPalette = HAT_COLOR_MAP[config.partyHatColorway];
  const modifyHatColors =
    config.headwear === "Party Hat" && config.partyHatColorway !== "Gold & Black";
  const removeConeHat = config.headwear !== "Party Hat";

  for (let y = 0; y < size; y++) {
    const yn = y / size;
    for (let x = 0; x < size; x++) {
      const p = y * size + x;
      const i = p * 4;
      if (data[i + 3] === 0) continue;

      const xn = x / size;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // 1. Party Hat Removal (for Top Hat, Crown, Beanie, None)
      if (removeConeHat && xn > 0.16 && xn < 0.505 && yn < 0.37) {
        const cutY = hatCutLineY(xn);
        if (yn < cutY - 0.002) {
          data[i + 3] = 0;
          continue;
        }
      }

      // 2. Party Hat Colorway Recoloring (keep black ink & "2027" text crisp!)
      if (modifyHatColors && xn > 0.18 && xn < 0.50 && yn < 0.358) {
        const cutY = hatCutLineY(xn) + 0.032;
        if (yn < cutY) {
          if (r > 170 && g > 125 && b < 125) {
            const shade = Math.max(0.55, Math.min(1.18, lum / 195));
            data[i] = Math.min(255, Math.round(hatPalette.gold[0] * shade));
            data[i + 1] = Math.min(255, Math.round(hatPalette.gold[1] * shade));
            data[i + 2] = Math.min(255, Math.round(hatPalette.gold[2] * shade));
          } else if (lum > 24 && lum < 88 && sat < 34) {
            const shade = Math.max(0.65, Math.min(1.25, lum / 40));
            data[i] = Math.min(255, Math.round(hatPalette.stripe[0] * shade));
            data[i + 1] = Math.min(255, Math.round(hatPalette.stripe[1] * shade));
            data[i + 2] = Math.min(255, Math.round(hatPalette.stripe[2] * shade));
          }
        }
      }

      // 3. Lower Torso Outfit & Bowtie Recoloring (y > 0.65 * S)
      if (yn > 0.65 && config.outfit !== "Tuxedo") {
        // Charcoal suit jacket pixels (skip pure black ink lines lum <= 18)
        const isSuitCharcoal = lum > 18 && lum < 80 && sat < 30;
        // Yellow bowtie pixels
        const isBowtieYellow =
          xn > 0.37 && xn < 0.64 && yn > 0.80 && yn < 0.96 && r > 175 && g > 130 && b < 118;

        if (config.outfit === "Party Suit") {
          if (isSuitCharcoal) {
            const shade = Math.max(0.55, Math.min(1.4, lum / 34));
            data[i] = Math.min(255, Math.round(12 * shade));
            data[i + 1] = Math.min(255, Math.round(132 * shade));
            data[i + 2] = Math.min(255, Math.round(62 * shade));
          } else if (isBowtieYellow) {
            data[i] = Math.min(255, Math.round(r * 1.05));
            data[i + 1] = Math.min(255, Math.round(g * 1.02));
            data[i + 2] = Math.max(20, Math.round(b * 0.72));
          }
        } else if (config.outfit === "Gold Bow Tie") {
          // Crisp ivory dinner jacket + gleaming richer gold bowtie
          if (isSuitCharcoal && !(xn > 0.17 && xn < 0.33 && yn > 0.75)) {
            const shade = Math.max(0.75, Math.min(1.06, 0.88 + (lum - 30) / 140));
            data[i] = Math.min(255, Math.round(244 * shade));
            data[i + 1] = Math.min(255, Math.round(234 * shade));
            data[i + 2] = Math.min(255, Math.round(210 * shade));
          } else if (isBowtieYellow) {
            data[i] = Math.min(255, Math.round(252));
            data[i + 1] = Math.min(255, Math.round(Math.max(185, g * 1.06)));
            data[i + 2] = Math.max(20, Math.round(b * 0.52));
          }
        }
      }
    }
  }

  const sc = getScratchCanvas(size);
  const sctx = sc.getContext("2d", { willReadFrequently: true });
  if (sctx) {
    sctx.clearRect(0, 0, size, size);
    sctx.putImageData(cloned, 0, 0);
  }
  return sc;
}

function drawHeadDomePatch(ctx: CanvasRenderingContext2D, size: number) {
  ctx.save();
  // Smooth Pepe green dome patch closing the cutout gap cleanly
  ctx.beginPath();
  ctx.moveTo(size * 0.256, size * 0.382);
  ctx.quadraticCurveTo(size * 0.285, size * 0.245, size * 0.455, size * 0.245);
  ctx.lineTo(size * 0.502, size * 0.282);
  ctx.lineTo(size * 0.47, size * 0.355);
  ctx.closePath();
  ctx.fillStyle = "#5E953A";
  ctx.fill();

  // Subtle shaded left rim matching nypepe-logo.png forehead_left (#46792C)
  ctx.beginPath();
  ctx.moveTo(size * 0.258, size * 0.378);
  ctx.quadraticCurveTo(size * 0.286, size * 0.26, size * 0.445, size * 0.252);
  ctx.quadraticCurveTo(size * 0.33, size * 0.295, size * 0.305, size * 0.382);
  ctx.closePath();
  ctx.fillStyle = "rgba(70, 121, 44, 0.35)";
  ctx.fill();

  // Crisp #111712 outer ink dome line
  ctx.beginPath();
  ctx.moveTo(size * 0.256, size * 0.382);
  ctx.quadraticCurveTo(size * 0.288, size * 0.242, size * 0.468, size * 0.246);
  ctx.lineWidth = size * 0.0085;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#111712";
  ctx.stroke();
  ctx.restore();
}

function drawHeadwear(ctx: CanvasRenderingContext2D, size: number, headwear: PfpHeadwear) {
  if (headwear === "Party Hat") return;

  drawHeadDomePatch(ctx, size);
  if (headwear === "None") return;

  const lw = size * 0.0085;
  ctx.save();
  ctx.translate(size * 0.425, size * 0.275);
  ctx.rotate(-0.26);

  if (headwear === "Top Hat") {
    // Hat body
    ctx.beginPath();
    ctx.moveTo(-size * 0.145, 0);
    ctx.lineTo(-size * 0.125, -size * 0.19);
    ctx.quadraticCurveTo(0, -size * 0.225, size * 0.125, -size * 0.19);
    ctx.lineTo(size * 0.145, 0);
    ctx.closePath();
    ctx.fillStyle = "#1E2220";
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = "#111712";
    ctx.lineJoin = "round";
    ctx.stroke();

    // Subtle specular sheen
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.roundRect(-size * 0.095, -size * 0.17, size * 0.045, size * 0.12, 8);
    ctx.fill();

    // Gold "2027" ribbon band
    ctx.fillStyle = "#F4C844";
    ctx.strokeStyle = "#111712";
    ctx.lineWidth = lw * 0.82;
    ctx.beginPath();
    ctx.roundRect(-size * 0.145, -size * 0.068, size * 0.29, size * 0.058, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#111712";
    ctx.font = `700 ${Math.round(size * 0.041)}px "Lilita One", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("2027", 0, -size * 0.037);

    // Wide brim
    ctx.beginPath();
    ctx.ellipse(0, size * 0.004, size * 0.22, size * 0.036, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#1A1E1C";
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = "#111712";
    ctx.stroke();
  } else if (headwear === "Crown") {
    // 3-point royal gold crown
    ctx.beginPath();
    ctx.moveTo(-size * 0.17, size * 0.01);
    ctx.lineTo(-size * 0.20, -size * 0.155);
    ctx.lineTo(-size * 0.075, -size * 0.075);
    ctx.lineTo(0, -size * 0.195);
    ctx.lineTo(size * 0.075, -size * 0.075);
    ctx.lineTo(size * 0.20, -size * 0.155);
    ctx.lineTo(size * 0.17, size * 0.01);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, -size * 0.2, 0, size * 0.02);
    grad.addColorStop(0, "#FFE066");
    grad.addColorStop(1, "#E2A91A");
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111712";
    ctx.stroke();

    // Base rim bar
    ctx.fillStyle = "#D49816";
    ctx.beginPath();
    ctx.roundRect(-size * 0.172, -size * 0.035, size * 0.344, size * 0.048, 8);
    ctx.fill();
    ctx.stroke();

    // Gems
    const gems: Array<[number, string]> = [
      [-size * 0.095, "#E84B3C"],
      [0, "#07A843"],
      [size * 0.095, "#2F9BFF"],
    ];
    for (const [gx, col] of gems) {
      ctx.beginPath();
      ctx.arc(gx, -size * 0.011, size * 0.016, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = lw * 0.55;
      ctx.stroke();
    }
    // Crown tip spheres
    const tips: Array<[number, number]> = [
      [-size * 0.20, -size * 0.16],
      [0, -size * 0.20],
      [size * 0.20, -size * 0.16],
    ];
    for (const [tx, ty] of tips) {
      ctx.beginPath();
      ctx.arc(tx, ty, size * 0.022, 0, Math.PI * 2);
      ctx.fillStyle = "#F4C844";
      ctx.fill();
      ctx.lineWidth = lw * 0.7;
      ctx.stroke();
    }
  } else if (headwear === "Beanie") {
    // Pom-pom
    ctx.beginPath();
    ctx.arc(0, -size * 0.195, size * 0.046, 0, Math.PI * 2);
    ctx.fillStyle = "#F4C844";
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = "#111712";
    ctx.stroke();

    // Knit dome
    ctx.beginPath();
    ctx.moveTo(-size * 0.185, -size * 0.01);
    ctx.bezierCurveTo(
      -size * 0.18,
      -size * 0.195,
      size * 0.18,
      -size * 0.195,
      size * 0.185,
      -size * 0.01
    );
    ctx.closePath();
    ctx.fillStyle = "#07A843";
    ctx.fill();
    ctx.stroke();

    // Ribbed cuff
    ctx.beginPath();
    ctx.roundRect(-size * 0.205, -size * 0.042, size * 0.41, size * 0.078, size * 0.028);
    ctx.fillStyle = "#F4C844";
    ctx.fill();
    ctx.stroke();

    // Rib lines
    ctx.lineWidth = lw * 0.55;
    for (let k = -3; k <= 3; k++) {
      const rx = k * size * 0.048;
      ctx.beginPath();
      ctx.moveTo(rx, -size * 0.036);
      ctx.lineTo(rx, size * 0.028);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawOutfitOverlay(ctx: CanvasRenderingContext2D, size: number, outfit: PfpOutfit) {
  if (outfit === "Gold Bow Tie") {
    // Gleaming cartoon sparkle accents next to the gold bowtie
    drawFourPointStar(ctx, size * 0.405, size * 0.845, size * 0.022, "#FFF9EB", "#111712", 4);
    drawFourPointStar(ctx, size * 0.60, size * 0.86, size * 0.018, "#FFF9EB", "#111712", 3.5);
  }
}

function drawEyesOverlay(ctx: CanvasRenderingContext2D, size: number, eyes: PfpEyes) {
  if (eyes === "Standard") return;
  const lw = size * 0.0085;

  if (eyes === "Cool Shades") {
    ctx.save();
    // Side temple arm going toward left ear
    ctx.beginPath();
    ctx.moveTo(size * 0.305, size * 0.425);
    ctx.lineTo(size * 0.415, size * 0.445);
    ctx.lineCap = "round";
    ctx.lineWidth = size * 0.022;
    ctx.strokeStyle = "#111712";
    ctx.stroke();
    ctx.lineWidth = size * 0.011;
    ctx.strokeStyle = "#F4C844";
    ctx.stroke();

    // Left Lens (gold-framed dark aviator/wayfarer)
    const drawLens = (x: number, y: number, w: number, h: number) => {
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.12);
      ctx.quadraticCurveTo(x + w * 0.5, y - h * 0.08, x + w, y + h * 0.14);
      ctx.lineTo(x + w * 0.94, y + h * 0.72);
      ctx.quadraticCurveTo(x + w * 0.5, y + h * 1.12, x + w * 0.06, y + h * 0.78);
      ctx.closePath();

      // Gold outer bezel
      ctx.fillStyle = "#1A221D";
      ctx.fill();
      ctx.lineWidth = size * 0.02;
      ctx.strokeStyle = "#111712";
      ctx.lineJoin = "round";
      ctx.stroke();

      ctx.lineWidth = size * 0.0095;
      ctx.strokeStyle = "#F4C844";
      ctx.stroke();

      // Diagonal cartoon shine streak
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.beginPath();
      ctx.moveTo(x + w * 0.16, y + h);
      ctx.lineTo(x + w * 0.38, y);
      ctx.lineTo(x + w * 0.54, y);
      ctx.lineTo(x + w * 0.32, y + h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.beginPath();
      ctx.moveTo(x + w * 0.52, y + h);
      ctx.lineTo(x + w * 0.74, y);
      ctx.lineTo(x + w * 0.82, y);
      ctx.lineTo(x + w * 0.60, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    drawLens(size * 0.395, size * 0.422, size * 0.205, size * 0.105);
    drawLens(size * 0.625, size * 0.42, size * 0.20, size * 0.105);

    // Gold nose bridge
    ctx.beginPath();
    ctx.moveTo(size * 0.59, size * 0.45);
    ctx.quadraticCurveTo(size * 0.612, size * 0.432, size * 0.635, size * 0.45);
    ctx.lineWidth = size * 0.02;
    ctx.strokeStyle = "#111712";
    ctx.stroke();
    ctx.lineWidth = size * 0.01;
    ctx.strokeStyle = "#F4C844";
    ctx.stroke();
    ctx.restore();
  } else if (eyes === "2027 Glasses") {
    ctx.save();
    // Temple arm
    ctx.beginPath();
    ctx.moveTo(size * 0.305, size * 0.438);
    ctx.lineTo(size * 0.40, size * 0.458);
    ctx.lineCap = "round";
    ctx.lineWidth = size * 0.02;
    ctx.strokeStyle = "#111712";
    ctx.stroke();
    ctx.lineWidth = size * 0.01;
    ctx.strokeStyle = "#F4C844";
    ctx.stroke();

    // Bold "2 0 2 7" novelty glasses
    ctx.font = `700 ${Math.round(size * 0.145)}px "Lilita One", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = size * 0.022;
    ctx.strokeStyle = "#111712";
    ctx.fillStyle = "#F4C844";

    const digits: Array<[string, number, number]> = [
      ["2", 0.435, 0.478],
      ["0", 0.545, 0.475],
      ["2", 0.665, 0.473],
      ["7", 0.775, 0.473],
    ];
    for (const [d, dx, dy] of digits) {
      ctx.strokeText(d, size * dx, size * dy);
      ctx.fillText(d, size * dx, size * dy);
    }
    drawFourPointStar(ctx, size * 0.825, size * 0.405, size * 0.025, "#FFF9EB", "#111712", 4);
    drawFourPointStar(ctx, size * 0.39, size * 0.415, size * 0.02, "#FFF9EB", "#111712", 3.5);
    ctx.restore();
  } else if (eyes === "Laser Eyes") {
    const pupils: Array<[number, number]> = [
      [size * 0.515, size * 0.468],
      [size * 0.705, size * 0.468],
    ];
    ctx.save();
    for (const [px, py] of pupils) {
      // Wide outer emerald-gold glow beam shooting right
      const beamGrad = ctx.createLinearGradient(px, py, size * 1.05, py + size * 0.06);
      beamGrad.addColorStop(0, "rgba(244, 200, 68, 0.96)");
      beamGrad.addColorStop(0.5, "rgba(32, 224, 98, 0.88)");
      beamGrad.addColorStop(1, "rgba(32, 224, 98, 0.05)");

      ctx.beginPath();
      ctx.moveTo(px, py - size * 0.012);
      ctx.lineTo(size * 1.05, py - size * 0.055);
      ctx.lineTo(size * 1.05, py + size * 0.14);
      ctx.lineTo(px, py + size * 0.014);
      ctx.closePath();
      ctx.fillStyle = beamGrad;
      ctx.fill();

      // Hot core ray
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(size * 1.05, py + size * 0.042);
      ctx.lineWidth = size * 0.014;
      ctx.strokeStyle = "#FFFBE0";
      ctx.stroke();

      // Starburst flare on eye
      drawFourPointStar(ctx, px, py, size * 0.052, "#F4C844", "#111712", lw * 0.45);
      drawFourPointStar(ctx, px, py, size * 0.026, "#FFFFFF", "#F4C844", 1.5);
    }
    ctx.restore();
  }
}

function drawPartyHornAccessory(ctx: CanvasRenderingContext2D, size: number) {
  const lw = size * 0.0075;
  ctx.save();
  ctx.translate(size * 0.785, size * 0.635);
  ctx.rotate(-0.18);

  // Mouthpiece & cone
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.012);
  ctx.lineTo(size * 0.125, -size * 0.035);
  ctx.lineTo(size * 0.125, size * 0.035);
  ctx.lineTo(0, size * 0.012);
  ctx.closePath();
  ctx.fillStyle = "#F4C844";
  ctx.fill();
  ctx.lineWidth = lw;
  ctx.strokeStyle = "#111712";
  ctx.lineJoin = "round";
  ctx.stroke();

  // Green stripes
  ctx.fillStyle = "#07A843";
  ctx.beginPath();
  ctx.moveTo(size * 0.04, -size * 0.019);
  ctx.lineTo(size * 0.068, -size * 0.024);
  ctx.lineTo(size * 0.068, size * 0.024);
  ctx.lineTo(size * 0.04, size * 0.019);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Curled tip
  ctx.beginPath();
  ctx.arc(size * 0.132, 0, size * 0.036, 0, Math.PI * 2);
  ctx.fillStyle = "#E84B3C";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(size * 0.132, 0, size * 0.017, 0, Math.PI * 1.4);
  ctx.stroke();

  // Burst confetti
  drawFourPointStar(ctx, size * 0.175, -size * 0.055, size * 0.022, "#F4C844", "#111712", 3.5);
  drawFourPointStar(ctx, size * 0.19, size * 0.042, size * 0.016, "#07A843", "#111712", 3);
  ctx.restore();
}

export async function renderPepePfp(
  targetCanvas: HTMLCanvasElement,
  config: PfpConfig,
  options?: { applyCircleClip?: boolean }
): Promise<void> {
  const size = PFP_SIZE;
  if (targetCanvas.width !== size || targetCanvas.height !== size) {
    targetCanvas.width = size;
    targetCanvas.height = size;
  }

  const ctx = targetCanvas.getContext("2d");
  if (!ctx) return;

  const asset = await loadBaseAsset("/images/nypepe-logo.png");
  ctx.clearRect(0, 0, size, size);
  ctx.save();

  if (options?.applyCircleClip) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
  }

  // Layer 1: Background
  drawBackground(ctx, size, config.background);

  // Layer 2: Official Pepe Character (bg stripped + hat/outfit processed)
  const charCanvas = processCharacterLayer(asset, config);
  ctx.drawImage(charCanvas, 0, 0, size, size);

  // Layer 3: Head dome patch + alternate headwear
  drawHeadwear(ctx, size, config.headwear);

  // Layer 4: Hoodie neckline / gold bowtie sparkles
  drawOutfitOverlay(ctx, size, config.outfit);

  // Layer 5: Cartoon Eyes / Glasses
  drawEyesOverlay(ctx, size, config.eyes);

  // Layer 6: Foreground Accessories
  if (config.accessory === "Party Horn") {
    drawPartyHornAccessory(ctx, size);
  } else if (config.accessory === "Confetti") {
    drawConfettiLayer(ctx, size, 9912, 34, 10, true);
  }

  ctx.restore();
}

export function randomizePfpConfig(prev: PfpConfig): PfpConfig {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const randomNum = String(Math.floor(1 + Math.random() * 9999)).padStart(4, "0");
  return {
    background: pick(PFP_BACKGROUNDS),
    headwear: pick(PFP_HEADWEAR),
    partyHatColorway: pick(PARTY_HAT_COLORWAYS),
    eyes: pick(PFP_EYES),
    outfit: pick(PFP_OUTFITS),
    accessory: pick(PFP_ACCESSORIES),
    circleFrame: prev.circleFrame,
    badgeNumber: randomNum,
  };
}
