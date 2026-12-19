import type { LegacyInteriorZone } from "../legacy/globals.js";

export function drawInteriorAmbience(
  ctx: CanvasRenderingContext2D,
  z: LegacyInteriorZone,
  nowMs: number,
  isNight: boolean,
  tile: number
): void {
  const totalW = z.width * tile;
  const totalH = z.height * tile;
  const s = tile / 16;

  ctx.save();

  const pulse = 0.94 + Math.sin(nowMs * 0.005) * 0.06;

  // Soft sunlit window shafts during daytime, warm cozy amber pools at night (skip in basements/windowless barns)
  const northExits = (z.exits || []).filter((ex) => ex && ex.y0 === 1);
  const rawWinXs =
    z.width >= 18
      ? [
          Math.floor(z.width * 0.22) * tile,
          Math.floor(z.width * 0.5) * tile - tile / 2,
          Math.floor(z.width * 0.78) * tile - tile,
        ]
      : [Math.floor(z.width * 0.28) * tile, Math.floor(z.width * 0.72) * tile - tile];
  const winXs = rawWinXs.filter(
    (wx) =>
      !northExits.some((ex) => {
        const ex0 = ex.x0 * tile;
        const ex1 = ((ex.x1 ?? ex.x0) + 1) * tile;
        return wx <= ex1 && wx + tile >= ex0;
      })
  );

  if (!z.isBasement && !z.noWindows) {
    for (const wx of winXs) {
      const cx = wx + tile * 0.5;
      if (!isNight) {
        const grad = ctx.createLinearGradient(cx, 16 * s, cx + 18 * s, 96 * s);
        grad.addColorStop(0, "rgba(255, 244, 198, 0.22)");
        grad.addColorStop(1, "rgba(255, 244, 198, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(cx - 10 * s, 22 * s);
        ctx.lineTo(cx + 10 * s, 22 * s);
        ctx.lineTo(cx + 28 * s, 96 * s);
        ctx.lineTo(cx - 4 * s, 96 * s);
        ctx.closePath();
        ctx.fill();
      } else {
        const moonGrad = ctx.createLinearGradient(cx, 16 * s, cx + 10 * s, 74 * s);
        moonGrad.addColorStop(0, "rgba(155, 190, 255, 0.14)");
        moonGrad.addColorStop(1, "rgba(155, 190, 255, 0)");
        ctx.fillStyle = moonGrad;
        ctx.beginPath();
        ctx.moveTo(cx - 8 * s, 22 * s);
        ctx.lineTo(cx + 8 * s, 22 * s);
        ctx.lineTo(cx + 18 * s, 74 * s);
        ctx.lineTo(cx - 2 * s, 74 * s);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (z.noWindows) {
    for (const wx of winXs) {
      const lx = wx + tile * 0.5;
      const ly = 26 * s;
      const radius = 44 * s * pulse;
      const g = ctx.createRadialGradient(lx, ly, 3 * s, lx, ly, radius);
      g.addColorStop(0, "rgba(255, 210, 120, 0.24)");
      g.addColorStop(1, "rgba(255, 210, 120, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Warm radial glow around fireplaces, stoves, ovens, blast furnaces, brooder lamps, and floor lamps
  for (const f of z.furniture || []) {
    const k = f.kind || f.type;
    if (
      k === "hearth" ||
      k === "fireplace" ||
      k === "lamp" ||
      k === "stove" ||
      k === "forge" ||
      k === "oven" ||
      k === "blast-furnace" ||
      k === "brooder-lamp"
    ) {
      const gx = (f.tx + ((f.w || 1) * 0.5)) * tile;
      const gy = (f.ty + ((f.h || 1) * 0.5)) * tile;
      const radius =
        (k === "fireplace" || k === "forge" || k === "blast-furnace" || k === "oven" ? 64 : 46) * s * pulse;
      const g = ctx.createRadialGradient(gx, gy, 4 * s, gx, gy, radius);
      g.addColorStop(0, isNight ? "rgba(255, 178, 78, 0.34)" : "rgba(255, 188, 96, 0.18)");
      g.addColorStop(1, "rgba(255, 178, 78, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle corner vignette for cozy interior depth
  const vig = ctx.createRadialGradient(
    totalW * 0.5,
    totalH * 0.5,
    Math.min(totalW, totalH) * 0.35,
    totalW * 0.5,
    totalH * 0.5,
    Math.max(totalW, totalH) * 0.72
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, isNight ? "rgba(10, 12, 26, 0.24)" : "rgba(32, 18, 8, 0.1)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, totalW, totalH);

  ctx.restore();
}
