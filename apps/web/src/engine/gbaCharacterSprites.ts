import { CROPS, ITEMS, METALS } from "@hearthroot/shared";
import type { LegacyCharacter } from "../legacy/globals.js";

export interface SheetFrame {
  x: number;
  y: number;
  w: number;
  h: number;
}

const gbaSheetCache = new Map<string, HTMLCanvasElement>();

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
