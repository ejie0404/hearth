import { CROPS, ITEMS, METALS } from "@hearthroot/shared";
import type { LegacyCharacter } from "../legacy/globals.js";

export interface SheetFrame {
  x: number;
  y: number;
  w: number;
  h: number;
}

const gbaSheetCache = new Map<string, HTMLCanvasElement>();
const villagerBackCache = new Map<string, HTMLCanvasElement>();

function parseHexRgb(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex || !hex.startsWith("#")) return fallback;
  const raw = hex.slice(1);
  if (raw.length === 3) {
    const r = parseInt(raw[0] + raw[0], 16);
    const g = parseInt(raw[1] + raw[1], 16);
    const b = parseInt(raw[2] + raw[2], 16);
    return Number.isFinite(r + g + b) ? [r, g, b] : fallback;
  }
  if (raw.length >= 6) {
    const n = parseInt(raw.slice(0, 6), 16);
    if (Number.isFinite(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return fallback;
}

function shadeRgb(rgb: [number, number, number], t: number): [number, number, number] {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t))));
  return [ch(rgb[0]), ch(rgb[1]), ch(rgb[2])];
}

function shade(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t))));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

export function buildMatsSheet(): { img: HTMLCanvasElement; frames: Record<string, SheetFrame> } {
  const ids = Object.keys(ITEMS).filter((id) => ITEMS[id].sheet === "mats");
  const c = document.createElement("canvas");
  c.width = Math.max(16, 16 * ids.length);
  c.height = 16;
  const g = c.getContext("2d")!;
  const frames: Record<string, SheetFrame> = {};

  ids.forEach((id, i) => {
    const ox = i * 16;
    const p = (x: number, y: number, w: number, h: number, col: string) => {
      g.fillStyle = col;
      g.fillRect(ox + x, y, w, h);
    };
    const col = METALS[id.split("-")[1]] || "#8ff0ff";
    if (id.startsWith("ore-")) {
      p(3, 4, 10, 10, "#1c1420");
      p(2, 6, 12, 6, "#1c1420");
      p(4, 5, 8, 8, "#7d7a86");
      p(3, 7, 10, 4, "#7d7a86");
      p(4, 5, 7, 1, "#a19eab");
      p(4, 12, 8, 1, "#57545f");
      p(5, 7, 2, 2, col);
      p(9, 6, 2, 2, shade(col, 0.3));
      p(7, 10, 2, 1, col);
      p(10, 9, 1, 2, shade(col, -0.2));
    } else if (id.startsWith("bar-")) {
      p(1, 8, 14, 6, "#1c1420");
      p(3, 5, 10, 4, "#1c1420");
      p(2, 9, 12, 4, shade(col, -0.25));
      p(4, 6, 8, 3, col);
      p(3, 9, 10, 1, shade(col, 0.35));
      p(5, 6, 4, 1, shade(col, 0.6));
    } else if (id.startsWith("sprinkler-")) {
      p(3, 11, 10, 3, "#1c1420");
      p(4, 11, 8, 2, shade(col, -0.35));
      p(7, 4, 2, 8, "#1c1420");
      p(2, 5, 12, 2, "#1c1420");
      p(7, 5, 2, 6, col);
      p(3, 5, 10, 1, col);
      p(7, 4, 2, 1, shade(col, 0.5));
      p(1, 3, 1, 1, "#5baae8");
      p(14, 3, 1, 1, "#5baae8");
      p(4, 2, 1, 1, "#c4eeff");
      p(11, 2, 1, 1, "#c4eeff");
    } else if (id === "compost") {
      p(2, 7, 12, 7, "#1c1420");
      p(4, 5, 8, 2, "#1c1420");
      p(3, 8, 10, 5, "#5e3b1a");
      p(5, 6, 6, 2, "#7a4f28");
      p(5, 9, 1, 1, "#85cf48");
      p(9, 7, 2, 1, "#85cf48");
    } else if (id === "tonic" || id === "bodigizer-xl") {
      const liq = id === "bodigizer-xl" ? "#e84a3c" : "#5eb868";
      const hi = id === "bodigizer-xl" ? "#ffad99" : "#b9f5c3";
      p(6, 1, 4, 3, "#1c1420");
      p(4, 4, 8, 10, "#1c1420");
      p(7, 2, 2, 2, "#c48449");
      p(5, 7, 6, 6, liq);
      p(5, 5, 6, 2, "#d9f0e0");
      p(6, 8, 1, 3, hi);
    } else if (id === "animal-medicine") {
      // Teal glass tonic bottle with green cross label & cork stopper
      p(6, 1, 5, 2, "#1c1420");
      p(5, 3, 7, 3, "#1c1420");
      p(4, 5, 9, 9, "#1c1420");
      p(7, 2, 3, 2, "#c48449");
      p(7, 2, 1, 1, "#e6ae73");
      p(6, 4, 5, 2, "#3ab6bd");
      p(6, 4, 1, 2, "#aef7f5");
      p(5, 6, 7, 7, "#1e8b94");
      p(5, 6, 2, 7, "#45c4c9");
      p(5, 6, 1, 2, "#c4fcf9");
      p(5, 12, 7, 1, "#135d66");
      p(6, 7, 5, 5, "#f7f3e4");
      p(6, 11, 5, 1, "#d9d0b8");
      p(8, 8, 1, 3, "#28a346");
      p(7, 9, 3, 1, "#28a346");
      p(8, 9, 1, 1, "#52d16f");
    } else if (id === "grape-juice") {
      // Purple glass bottle with cream label & grape tint
      p(6, 1, 4, 3, "#1c1420");
      p(5, 4, 6, 2, "#1c1420");
      p(4, 5, 8, 9, "#1c1420");
      p(7, 2, 2, 2, "#c48449");
      p(6, 4, 4, 2, "#7d389e");
      p(5, 6, 6, 7, "#6a2e85");
      p(5, 6, 2, 6, "#994fc2");
      p(6, 7, 1, 2, "#d8b2f2");
      p(5, 8, 6, 3, "#f7ecd2");
      p(7, 9, 2, 1, "#5d2278");
    } else if (id === "vintage-wine") {
      // Deep burgundy wine bottle with cork, foil neck & cream label
      p(6, 1, 4, 3, "#1c1420");
      p(5, 3, 6, 3, "#1c1420");
      p(4, 6, 8, 8, "#1c1420");
      p(7, 1, 2, 2, "#c89056");
      p(6, 3, 4, 3, "#9c1e34");
      p(6, 4, 4, 1, "#e2b857");
      p(5, 7, 6, 6, "#4a1224");
      p(5, 7, 2, 5, "#6e1932");
      p(5, 9, 6, 3, "#f5ead0");
      p(7, 10, 2, 1, "#9c1e34");
    } else if (id === "apple-cider") {
      // Warm amber mug with cinnamon stick & foam top
      p(8, 2, 3, 4, "#1c1420");
      p(3, 5, 9, 9, "#1c1420");
      p(11, 7, 3, 5, "#1c1420");
      p(11, 8, 2, 3, "#8a4a24");
      p(11, 9, 1, 1, "#1c1420");
      p(4, 6, 7, 7, "#d97a26");
      p(4, 7, 2, 5, "#f0a341");
      p(4, 6, 7, 2, "#fff2d6");
      p(9, 3, 2, 3, "#8a421d");
      p(9, 3, 1, 1, "#b86432");
    } else if (id === "country-bread") {
      // Golden-brown baked rustic loaf with scored crust highlights
      p(3, 5, 10, 8, "#1c1420");
      p(2, 7, 12, 5, "#1c1420");
      p(3, 8, 10, 3, "#c77c32");
      p(4, 6, 8, 4, "#e5a14e");
      p(3, 11, 10, 1, "#8a4b19");
      p(5, 7, 2, 1, "#ffe0a3");
      p(8, 7, 2, 1, "#ffe0a3");
      p(6, 9, 2, 1, "#b56522");
    } else if (id === "honey-muffin") {
      // Warm golden-brown domed muffin in paper cup with honey glaze
      p(4, 3, 8, 3, "#1c1420");
      p(3, 5, 10, 4, "#1c1420");
      p(4, 9, 8, 5, "#1c1420");
      p(5, 9, 6, 4, "#e6d2b5");
      p(6, 10, 1, 3, "#bfa178");
      p(9, 10, 1, 3, "#bfa178");
      p(4, 5, 8, 4, "#c9782a");
      p(5, 4, 6, 3, "#e89c3c");
      p(5, 4, 6, 2, "#ffd24c");
      p(6, 6, 2, 2, "#ffd24c");
      p(6, 4, 3, 1, "#fff3b0");
    } else if (id === "berry-tart") {
      // Golden pastry crust filled with ruby-red berries & cream highlight
      p(3, 5, 10, 4, "#1c1420");
      p(2, 7, 12, 6, "#1c1420");
      p(3, 8, 10, 4, "#d9933b");
      p(3, 11, 10, 1, "#b06c22");
      p(4, 8, 2, 1, "#f2b961");
      p(8, 8, 2, 1, "#f2b961");
      p(4, 6, 8, 3, "#c92238");
      p(5, 5, 6, 3, "#8f1326");
      p(5, 6, 2, 1, "#ff5e73");
      p(9, 6, 2, 1, "#ff5e73");
      p(7, 5, 2, 2, "#fff6e8");
    } else if (id === "farm-omelette") {
      // Fluffy golden folded omelette on a cream ceramic plate with herb flecks
      p(2, 8, 12, 6, "#1c1420");
      p(1, 9, 14, 4, "#1c1420");
      p(2, 10, 12, 3, "#f5efe0");
      p(3, 12, 10, 1, "#cfc0a2");
      p(3, 4, 10, 7, "#1c1420");
      p(2, 6, 12, 4, "#1c1420");
      p(3, 6, 10, 4, "#f0ae24");
      p(4, 5, 8, 4, "#ffd54f");
      p(4, 9, 8, 1, "#c97d14");
      p(5, 5, 5, 1, "#fff1a8");
      p(6, 7, 1, 1, "#48a842");
      p(9, 6, 1, 1, "#7ae067");
      p(10, 8, 1, 1, "#48a842");
    } else if (id === "mushroom-stew") {
      // Steaming rustic wooden bowl with rich broth, mushroom slices & herbs
      p(2, 6, 12, 8, "#1c1420");
      p(3, 5, 10, 3, "#1c1420");
      p(3, 8, 10, 5, "#8a4e26");
      p(4, 12, 8, 1, "#5c3114");
      p(3, 9, 3, 2, "#b57242");
      p(4, 6, 8, 2, "#7a3b1c");
      p(5, 6, 6, 1, "#a6592e");
      p(5, 5, 2, 2, "#f2e5ce");
      p(5, 5, 2, 1, "#c45032");
      p(9, 6, 2, 1, "#f08a24");
      p(8, 7, 1, 1, "#66bd4b");
      p(5, 2, 1, 2, "#fff5e0");
      p(10, 1, 1, 2, "#fff5e0");
    } else if (id === "herb-baked-fish") {
      // Whole golden roasted fish on a porcelain platter with herbs & lemon
      p(1, 7, 14, 7, "#1c1420");
      p(2, 10, 12, 3, "#e4ecf0");
      p(3, 12, 10, 1, "#b0bec7");
      p(2, 4, 10, 6, "#1c1420");
      p(11, 5, 3, 5, "#1c1420");
      p(3, 5, 8, 4, "#c97a32");
      p(4, 5, 6, 2, "#eba34d");
      p(3, 8, 8, 1, "#8a4a1a");
      p(12, 6, 1, 3, "#d9883b");
      p(4, 6, 1, 1, "#fff5dc");
      p(6, 7, 1, 1, "#703712");
      p(8, 7, 1, 1, "#703712");
      p(6, 4, 3, 1, "#52b848");
      p(9, 9, 2, 2, "#ffe44d");
    } else if (id === "seashell") {
      p(3, 5, 10, 8, "#1c1420");
      p(4, 6, 8, 6, "#f7c2cf");
      p(6, 5, 4, 2, "#ffeef3");
      p(5, 11, 6, 2, "#d98ca0");
      p(7, 7, 1, 4, "#fff8fa");
      p(9, 7, 1, 4, "#d98ca0");
    } else if (id === "wild-mushroom") {
      p(4, 4, 8, 5, "#1c1420");
      p(3, 6, 10, 3, "#1c1420");
      p(6, 9, 4, 4, "#1c1420");
      p(4, 6, 8, 2, "#c45032");
      p(5, 5, 6, 2, "#e06e4d");
      p(7, 9, 2, 3, "#f2e5ce");
      p(6, 6, 1, 1, "#fff5e0");
      p(9, 6, 1, 1, "#fff5e0");
    } else if (id === "truffle") {
      p(4, 3, 8, 10, "#1c1420");
      p(2, 5, 12, 6, "#1c1420");
      p(3, 6, 10, 5, "#593b2c");
      p(5, 4, 6, 8, "#6e4c3a");
      p(6, 5, 4, 3, "#8f6952");
      p(4, 9, 7, 3, "#3b261c");
    } else if (id.startsWith("jewel-")) {
      const band = id === "jewel-diamond" ? METALS.gold : METALS.silver;
      p(3, 6, 10, 8, "#1c1420");
      p(4, 7, 8, 6, band);
      p(6, 9, 4, 3, "#1c1420");
      p(6, 2, 4, 5, "#1c1420");
      p(7, 3, 2, 3, id === "jewel-diamond" ? "#8ff0ff" : "#5baae8");
    } else {
      p(4, 3, 8, 2, "#1c1420");
      p(2, 5, 12, 3, "#1c1420");
      p(4, 8, 8, 2, "#1c1420");
      p(6, 10, 4, 2, "#1c1420");
      p(5, 4, 6, 1, shade(col, 0.5));
      p(3, 6, 10, 1, shade(col, 0.2));
      p(5, 7, 6, 2, col);
      p(7, 9, 2, 2, shade(col, -0.3));
      p(4, 6, 2, 1, "#ffffff");
    }
    frames[id] = { x: ox, y: 0, w: 16, h: 16 };
  });
  void CROPS;
  return { img: c, frames };
}

export function recolorSheet(
  img: HTMLImageElement | HTMLCanvasElement,
  map?: Record<string, string>
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  if (!map || Object.keys(map).length === 0) return c;

  const data = g.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  const lut = new Map(
    Object.entries(map).map(([from, to]) => [parseInt(from.slice(1), 16), parseInt(to.slice(1), 16)])
  );
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const to = lut.get((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
    if (to !== undefined) {
      px[i] = to >> 16;
      px[i + 1] = (to >> 8) & 255;
      px[i + 2] = to & 255;
    }
  }
  g.putImageData(data, 0, 0);
  return c;
}

export function getVillagerGbaSheet(
  c: LegacyCharacter,
  baseImg: HTMLImageElement,
  sheetFrames: Record<string, SheetFrame>
): HTMLCanvasElement {
  const key = `gba_npc:${c.id}`;
  const cached = gbaSheetCache.get(key);
  if (cached && cached.width > 0 && cached.height > 0) return cached;

  // Portrait details (hair, glasses, hats) are drawn into each villager's own row by MineralTown2D/tools/gen_villagers.py.
  const canvas = recolorSheet(baseImg, c.recolor);
  if (canvas.width > 0 && canvas.height > 0) {
    gbaSheetCache.set(key, canvas);
  }
  return canvas;
}

/**
 * Synthesizes and caches a back-facing ("up") villager frame from the recolored down sprite
 * so NPCs without native up-frames show hair/back-of-head and shirt back instead of walking backwards.
 */
export function getVillagerBackSprite(
  c: LegacyCharacter,
  baseImg: HTMLImageElement,
  sheetFrames: Record<string, SheetFrame>,
  step: "idle-a" | "idle-b" | "walk-a" | "walk-b"
): HTMLCanvasElement | null {
  const key = `back:${c.id}:${step}`;
  const cached = villagerBackCache.get(key);
  if (cached && cached.width > 0 && cached.height > 0) return cached;

  const candidates =
    step === "walk-a"
      ? [`${c.prefix}-down-walk-a`, `${c.prefix}-down-idle-a`, `${c.prefix}-down-idle`, `${c.prefix}-down-idle-b`]
      : step === "walk-b"
      ? [`${c.prefix}-down-walk-b`, `${c.prefix}-down-idle-b`, `${c.prefix}-down-idle-a`, `${c.prefix}-down-idle`]
      : step === "idle-b"
      ? [`${c.prefix}-down-idle-b`, `${c.prefix}-down-idle-a`, `${c.prefix}-down-idle`]
      : [`${c.prefix}-down-idle-a`, `${c.prefix}-down-idle`, `${c.prefix}-down-idle-b`];

  const frameName = candidates.find((nm) => Boolean(sheetFrames[nm]));
  const frame = frameName ? sheetFrames[frameName] : undefined;
  if (!frame || frame.w <= 0 || frame.h <= 0) return null;

  const gbaSheet = getVillagerGbaSheet(c, baseImg, sheetFrames);
  if (!gbaSheet || gbaSheet.width <= 0 || gbaSheet.height <= 0) return null;

  const out = document.createElement("canvas");
  out.width = frame.w;
  out.height = frame.h;
  const g = out.getContext("2d");
  if (!g) return null;
  g.drawImage(gbaSheet, frame.x, frame.y, frame.w, frame.h, 0, 0, frame.w, frame.h);

  const w = frame.w;
  const h = frame.h;
  const imgData = g.getImageData(0, 0, w, h);
  const px = imgData.data;

  const hairMain = parseHexRgb(c.portrait?.hairColor, [90, 58, 40]);
  const hairShade = parseHexRgb(c.portrait?.hairShade, shadeRgb(hairMain, -0.32));
  const hairHi = shadeRgb(hairMain, 0.16);
  const outfitMain = parseHexRgb(c.portrait?.outfitMain, [77, 120, 80]);
  const outfitShade = shadeRgb(outfitMain, -0.24);
  const skinMain = parseHexRgb(c.portrait?.skin, [242, 198, 166]);
  const skinShade = shadeRgb(skinMain, -0.18);

  const accessory = c.portrait?.accessory || "";
  const hasHat = accessory === "cap" || accessory === "hat_mayor" || accessory === "hat_captain";
  const hairStyle = c.portrait?.hairStyle || "";
  const isBald = hairStyle === "elder_bald";
  const hasLongBackHair = hairStyle === "long_wavy" || hairStyle === "braids" || hairStyle === "ponytail";

  const headStartY = hasHat ? Math.floor(h * 0.31) : Math.floor(h * 0.28);
  const headEndY = Math.floor(h * 0.52);
  const torsoStartY = headEndY + 1;
  const torsoEndY = Math.floor(h * 0.81);
  const torsoMinX = Math.floor(w * 0.25);
  const torsoMaxX = Math.ceil(w * 0.75) - 1;
  const midX = (w - 1) / 2;

  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return px[(y * w + x) * 4 + 3] > 20;
  };

  // Snapshot alpha/outline mask before modifying RGB in-place
  const outlineMask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (px[idx + 3] <= 20) continue;
      const border = !isOpaque(x - 1, y) || !isOpaque(x + 1, y) || !isOpaque(x, y - 1) || !isOpaque(x, y + 1);
      const darkOutline = px[idx] + px[idx + 1] + px[idx + 2] < 165;
      if (border || darkOutline) outlineMask[y * w + x] = 1;
    }
  }

  for (let y = headStartY; y <= torsoEndY; y++) {
    for (let x = 0; x < w; x++) {
      const cell = y * w + x;
      const idx = cell * 4;
      if (px[idx + 3] <= 20 || outlineMask[cell]) continue;

      if (y <= headEndY) {
        const nearEdge = outlineMask[y * w + Math.max(0, x - 1)] === 1 || outlineMask[y * w + Math.min(w - 1, x + 1)] === 1;
        let col: [number, number, number];
        if (isBald && y <= Math.floor(h * 0.36) && Math.abs(x - midX) <= 3) {
          col = y === Math.floor(h * 0.36) ? skinShade : skinMain;
        } else if (y >= headEndY - 1 || nearEdge) {
          col = hairShade;
        } else if (y === headStartY + 1 && Math.abs(x - midX) <= 4) {
          col = hairHi;
        } else {
          col = hairMain;
        }
        px[idx] = col[0];
        px[idx + 1] = col[1];
        px[idx + 2] = col[2];
      } else if (y >= torsoStartY && x >= torsoMinX && x <= torsoMaxX) {
        let col: [number, number, number];
        if (hasLongBackHair && y <= torsoStartY + 2 && Math.abs(x - midX) <= 2.5) {
          col = y === torsoStartY + 2 ? hairShade : hairMain;
        } else if (y >= torsoEndY - 1 || x === torsoMinX || x === torsoMaxX) {
          col = outfitShade;
        } else {
          col = outfitMain;
        }
        px[idx] = col[0];
        px[idx + 1] = col[1];
        px[idx + 2] = col[2];
      }
    }
  }

  g.putImageData(imgData, 0, 0);
  villagerBackCache.set(key, out);
  return out;
}
