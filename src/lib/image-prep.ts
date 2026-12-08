// Browser-only: readies an uploaded garment picture. It removes a plain backdrop when the
// picture has no transparency, crops to the garment, and reads the garment's main colour.

export interface PreparedImage {
  blob: Blob;
  ratio: number;
  color: string;
  previewUrl: string;
}

const MAX_SIDE = 1400;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This file could not be read as a picture."));
    };
    img.src = url;
  });
}

/** Clears pixels connected to the border that match the border colour. */
function removeBackdrop(data: Uint8ClampedArray, w: number, h: number) {
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  let r = 0;
  let g = 0;
  let b = 0;
  for (const c of corners) {
    r += data[c * 4] ?? 0;
    g += data[c * 4 + 1] ?? 0;
    b += data[c * 4 + 2] ?? 0;
  }
  r /= 4;
  g /= 4;
  b /= 4;
  const tol = 46 * 46;
  const near = (i: number) => {
    const dr = (data[i * 4] ?? 0) - r;
    const dg = (data[i * 4 + 1] ?? 0) - g;
    const db = (data[i * 4 + 2] ?? 0) - b;
    return dr * dr + dg * dg + db * db < tol;
  };
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (i: number) => {
    if (seen[i] === 0 && near(i)) {
      seen[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (stack.length > 0) {
    const i = stack.pop()!;
    data[i * 4 + 3] = 0;
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < w * (h - 1)) push(i + w);
  }
}

function mainColor(data: Uint8ClampedArray): string {
  const counts = new Map<number, [number, number, number, number]>();
  for (let i = 0; i < data.length; i += 16) {
    if ((data[i + 3] ?? 0) < 200) continue;
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const e = counts.get(key);
    if (e) {
      e[0] += r;
      e[1] += g;
      e[2] += b;
      e[3] += 1;
    } else counts.set(key, [r, g, b, 1]);
  }
  let best: [number, number, number, number] = [136, 136, 136, 0];
  for (const e of counts.values()) if (e[3] > best[3]) best = e;
  const n = Math.max(1, best[3]);
  const hex = (v: number) =>
    Math.round(v / n)
      .toString(16)
      .padStart(2, "0");
  return `#${hex(best[0])}${hex(best[1])}${hex(best[2])}`;
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Your browser could not process this picture.");
  ctx.drawImage(img, 0, 0, w, h);
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;

  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 255) < 250) clear++;
  if (clear < w * h * 0.01) removeBackdrop(data, w, h);

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((data[(y * w + x) * 4 + 3] ?? 0) > 40) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error("No garment was found in this picture. Try another photo.");
  ctx.putImageData(image, 0, 0);
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const out = document.createElement("canvas");
  out.width = cw;
  out.height = ch;
  out.getContext("2d")!.drawImage(canvas, minX, minY, cw, ch, 0, 0, cw, ch);

  const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/webp", 0.9));
  if (!blob) throw new Error("Your browser could not save this picture.");
  return {
    blob,
    ratio: Math.round((cw / ch) * 1000) / 1000,
    color: mainColor(data),
    previewUrl: URL.createObjectURL(blob),
  };
}

/** Readies a category picture: the photo is kept whole and only made smaller. */
export async function prepareCover(file: File): Promise<Blob> {
  const img = await loadImage(file);
  const scale = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not process this picture.");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.82));
  if (!blob) throw new Error("Your browser could not process this picture.");
  return blob;
}
