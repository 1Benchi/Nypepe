"use client";

const cutoutCache = new Map<string, Promise<string>>();

/**
 * Computes a binary Uint8Array mask (1 = outer background, 0 = foreground)
 * using a fast 4-neighbor corner-seeded BFS flood-fill starting from all 4 outer
 * borders. Only border pixels matching the reference corner color (at (2,2))
 * within `tolerance` are seeded, protecting dark suit sleeves / outlines touching borders.
 */
export function computeOuterBgMask(
  imageData: ImageData,
  tolerance = 44
): Uint8Array {
  const { data, width, height } = imageData;
  const total = width * height;
  const mask = new Uint8Array(total); // 0 = keep, 1 = background

  const refIdx = (Math.min(2, height - 1) * width + Math.min(2, width - 1)) * 4;
  const refR = data[refIdx];
  const refG = data[refIdx + 1];
  const refB = data[refIdx + 2];
  const refA = data[refIdx + 3];

  if (refA <= 240) {
    return mask;
  }

  const tolSq = tolerance * tolerance;
  const matchesBg = (pixelIdx: number): boolean => {
    const i = pixelIdx * 4;
    const dr = data[i] - refR;
    const dg = data[i + 1] - refG;
    const db = data[i + 2] - refB;
    return dr * dr + dg * dg + db * db <= tolSq;
  };

  // Flat typed queue for high-speed BFS with zero GC churn
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const p = y * width + x;
    if (mask[p] === 0 && matchesBg(p)) {
      mask[p] = 1;
      queue[tail++] = p;
    }
  };

  // Seed all 4 outer borders
  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;

    if (x > 0) {
      const n = p - 1;
      if (mask[n] === 0 && matchesBg(n)) {
        mask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (x < width - 1) {
      const n = p + 1;
      if (mask[n] === 0 && matchesBg(n)) {
        mask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y > 0) {
      const n = p - width;
      if (mask[n] === 0 && matchesBg(n)) {
        mask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y < height - 1) {
      const n = p + width;
      if (mask[n] === 0 && matchesBg(n)) {
        mask[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  return mask;
}

/**
 * Applies the outer background mask to ImageData with a 1px smooth anti-aliased
 * alpha feather and subtle green-spill defringe along the #111712 ink outline.
 */
export function applyOuterBgMask(
  imageData: ImageData,
  mask: Uint8Array,
  tolerance = 44
): void {
  const { data, width, height } = imageData;
  const refIdx = (Math.min(2, height - 1) * width + Math.min(2, width - 1)) * 4;
  const refR = data[refIdx];
  const refG = data[refIdx + 1];
  const refB = data[refIdx + 2];

  // Clear confirmed outer background pixels
  for (let p = 0; p < mask.length; p++) {
    if (mask[p] === 1) {
      data[p * 4 + 3] = 0;
    }
  }

  // 1px smooth feather & defringe pass against the outer boundary
  const softOuter = tolerance * 2.1;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (mask[p] === 1) continue;

      const touchesBg =
        mask[p - 1] === 1 ||
        mask[p + 1] === 1 ||
        mask[p - width] === 1 ||
        mask[p + width] === 1;

      if (!touchesBg) continue;

      const i = p * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // Preserve deep black cartoon ink outlines solidly
      if (lum < 38) continue;

      const dist = Math.sqrt(
        (r - refR) * (r - refR) +
          (g - refG) * (g - refG) +
          (b - refB) * (b - refB)
      );

      if (dist < softOuter) {
        const t = Math.max(0, Math.min(1, (dist - tolerance * 0.65) / (softOuter - tolerance * 0.65)));
        data[i + 3] = Math.round(data[i + 3] * t);
        // Subtle green defringe so anti-aliased outline edge reads cleanly
        if (g > r + 15 && g > b + 15) {
          data[i + 1] = Math.round((r + b) * 0.5 + (g - (r + b) * 0.5) * 0.35);
        }
      }
    }
  }
}

/**
 * Strips solid outer background color from an image URL using a corner-seeded
 * BFS flood-fill, caching the resulting Blob/Data URL in memory.
 * If the image already has transparency (top-left pixel alpha <= 240), returns imgUrl untouched.
 */
export function stripOuterBackground(
  imgUrl: string,
  tolerance = 44
): Promise<string> {
  if (typeof window === "undefined") {
    return Promise.resolve(imgUrl);
  }

  const cacheKey = `${imgUrl}::${tolerance}`;
  const existing = cutoutCache.get(cacheKey);
  if (existing) return existing;

  const task = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      try {
        // Cap working size slightly for ultra-fast mobile performance while staying crisp
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(imgUrl);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);

        const tlAlpha = imageData.data[(Math.min(2, h - 1) * w + Math.min(2, w - 1)) * 4 + 3];
        if (tlAlpha <= 240) {
          resolve(imgUrl);
          return;
        }

        const mask = computeOuterBgMask(imageData, tolerance);
        applyOuterBgMask(imageData, mask, tolerance);
        ctx.putImageData(imageData, 0, 0);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(URL.createObjectURL(blob));
            } else {
              resolve(canvas.toDataURL("image/png"));
            }
          },
          "image/png"
        );
      } catch {
        resolve(imgUrl);
      }
    };

    img.onerror = () => {
      cutoutCache.delete(cacheKey);
      resolve(imgUrl);
    };

    img.src = imgUrl;
  });

  cutoutCache.set(cacheKey, task);
  return task;
}
