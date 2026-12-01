export interface RetroFenceCatalogEntry {
  file?: string;
  cellSize?: [number, number];
  names?: string[];
}

export interface RetroFenceSheet {
  imagePath: string;
  cellW: number;
  cellH: number;
  indexByFrame: Record<string, number>;
}

export interface RetroFenceRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dw: number;
  dh: number;
}

/**
 * Parses `sheets.fences_retro` from `retro_catalog.json` into a lookup table
 * mapping fence frame names to 0-based sprite cell indices.
 */
export function parseRetroFenceSheet(retroCatalog: {
  sheets?: { fences_retro?: RetroFenceCatalogEntry };
}): RetroFenceSheet | null {
  const entry = retroCatalog?.sheets?.fences_retro;
  if (!entry?.file) return null;

  const cellW = Number(entry.cellSize?.[0]) || 32;
  const cellH = Number(entry.cellSize?.[1]) || 32;
  const indexByFrame: Record<string, number> = {};
  (entry.names || []).forEach((name, idx) => {
    indexByFrame[name] = idx;
  });

  return {
    imagePath: `/assets_retro/${entry.file}`,
    cellW,
    cellH,
    indexByFrame,
  };
}

/**
 * Resolves source and destination rectangles for a retro fence frame.
 * `fences_retro.png` is authored at rendered 32x32 tile resolution, so `dw`/`dh`
 * match `cellW`/`cellH` directly without multiplying by `SCALE`.
 */
export function getRetroFenceRect(
  sheet: RetroFenceSheet | null,
  frame: string
): RetroFenceRect | null {
  if (!sheet) return null;
  const idx = sheet.indexByFrame[frame];
  if (idx === undefined) return null;

  return {
    sx: idx * sheet.cellW,
    sy: 0,
    sw: sheet.cellW,
    sh: sheet.cellH,
    dw: sheet.cellW,
    dh: sheet.cellH,
  };
}
