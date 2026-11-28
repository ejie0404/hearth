// The fishing combo panel shown above the farmer while landing a hooked fish: a marker sweeps across the bar
// and the player presses when it's inside the gold zone. Drawn in world space (inside the camera transform)
// so it scales with the zoom like everything else.
import type { ComboStep } from "@hearthroot/shared";

const W = 150;
const H = 46;
// Border tint hints at how rare (and so how hard) the hooked fish is.
const RARITY_TINT: Record<string, string> = {
  "fish-small": "#f5e6c8",
  "fish-trout": "#8fd18a",
  "fish-bream": "#6fb6ff",
  "fish-gold": "#ffd34d",
};

export interface ComboView {
  fishId: string;
  steps: ComboStep[];
  step: number; // index of the step being played (steps.length once all are landed)
  stepStartAt: number; // performance.now() ms when the current sweep starts (in the future during a pause)
}

/** (cx, bottom) is the panel's bottom-centre in world px; nowPerf is performance.now(). */
export function drawReelPanel(
  ctx: CanvasRenderingContext2D,
  combo: ComboView,
  cx: number,
  bottom: number,
  keyLabel: string,
  landing: boolean,
  nowPerf: number
): void {
  const x = Math.round(cx - W / 2);
  const y = Math.round(bottom - H);
  const step = combo.steps[Math.min(combo.step, combo.steps.length - 1)];
  const sinceStart = nowPerf - combo.stepStartAt;
  const paused = sinceStart < 0; // lead-in after hooking, or the "Hit!" pause between steps
  ctx.save();
  ctx.fillStyle = "rgba(28, 20, 32, 0.88)";
  ctx.strokeStyle = RARITY_TINT[combo.fishId] ?? "#f5e6c8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, W, H, 6);
  ctx.fill();
  ctx.stroke();

  ctx.font = "bold 10px sans-serif";
  ctx.textAlign = "center";
  const title = landing ? "Landing it..." : !paused ? `Press ${keyLabel} in the gold!` : combo.step === 0 ? "Hooked! Get ready..." : "Hit!";
  ctx.fillStyle = paused && combo.step > 0 ? "#9ff08f" : "#fff3d6";
  ctx.fillText(title, x + W / 2, y + 13);

  const bx = x + 10;
  const bw = W - 20;
  ctx.fillStyle = "#3a2c3a";
  ctx.fillRect(bx, y + 18, bw, 10);
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(bx + bw * step.zoneStart, y + 18, Math.max(2, bw * step.zoneWidth), 10);
  if (!landing) {
    const at = paused ? 0 : Math.min(1, sinceStart / step.sweepMs);
    ctx.fillStyle = "#fffcf2";
    ctx.fillRect(Math.round(bx + bw * at) - 1, y + 15, 3, 16);
  }

  // One pip per step: filled once landed.
  const n = combo.steps.length;
  for (let i = 0; i < n; i++) {
    const px = x + W / 2 + (i - (n - 1) / 2) * 10;
    ctx.beginPath();
    ctx.arc(px, y + 37, 3, 0, Math.PI * 2);
    if (i < combo.step) {
      ctx.fillStyle = "#9ff08f";
      ctx.fill();
    } else {
      ctx.strokeStyle = i === combo.step ? "#fff3d6" : "#7d6a7d";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}
