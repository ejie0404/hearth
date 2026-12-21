import { useEffect, useRef } from "react";

const BG_SRC = "/assets/screens/title_bg.jpg?v=2";

interface SmokePuff {
  originU: number;
  originV: number;
  phase: number;
  period: number;
  driftU: number;
  riseV: number;
  startR: number;
  endR: number;
  maxAlpha: number;
  wobbleAmp: number;
  wobbleFreq: number;
  color: string;
}

interface CloudWisp {
  baseU: number;
  v: number;
  rx: number;
  ry: number;
  speed: number;
  alpha: number;
  tint: string;
}

interface WaterShimmer {
  branch: "upper" | "lower";
  phase: number;
  speed: number;
  length: number;
  alpha: number;
  lateralOffset: number;
}

interface FloatingLeaf {
  startU: number;
  startV: number;
  speedU: number;
  driftV: number;
  phase: number;
  size: number;
  flutterAmp: number;
  flutterFreq: number;
  spinSpeed: number;
  color: string;
}

interface Firefly {
  u: number;
  v: number;
  driftAmpU: number;
  driftAmpV: number;
  phase: number;
  pulseFreq: number;
  moveFreq: number;
  size: number;
}

const UPPER_STREAM: ReadonlyArray<readonly [number, number]> = [
  [0.33, 0.59],
  [0.37, 0.66],
  [0.31, 0.71],
  [0.39, 0.76],
];

const LOWER_STREAM: ReadonlyArray<readonly [number, number]> = [
  [0.54, 0.87],
  [0.63, 0.98],
];

const HEARTH_LIGHTS: ReadonlyArray<{ u: number; v: number; r: number; baseAlpha: number; phase: number }> = [
  { u: 0.818, v: 0.558, r: 0.048, baseAlpha: 0.24, phase: 0.0 }, // Porch lantern
  { u: 0.640, v: 0.540, r: 0.036, baseAlpha: 0.14, phase: 1.4 }, // Left lower window
  { u: 0.725, v: 0.540, r: 0.036, baseAlpha: 0.14, phase: 2.7 }, // Right lower window
  { u: 0.680, v: 0.415, r: 0.032, baseAlpha: 0.12, phase: 4.1 }, // Upper gable window
];

const SUN_RAYS: ReadonlyArray<{ angle: number; width: number; length: number; alpha: number; phase: number }> = [
  { angle: 0.22, width: 0.085, length: 0.85, alpha: 0.075, phase: 0.2 },
  { angle: 0.42, width: 0.11, length: 0.95, alpha: 0.09, phase: 1.6 },
  { angle: 0.64, width: 0.075, length: 0.78, alpha: 0.065, phase: 3.1 },
  { angle: 0.84, width: 0.095, length: 0.68, alpha: 0.055, phase: 4.5 },
  { angle: -0.04, width: 0.07, length: 0.75, alpha: 0.055, phase: 2.4 },
];

function createSmokePuffs(): SmokePuff[] {
  const puffs: SmokePuff[] = [];
  // Main farmhouse chimney
  for (let i = 0; i < 12; i++) {
    puffs.push({
      originU: 0.785,
      originV: 0.295,
      phase: i / 12,
      period: 8.5 + (i % 3) * 0.9,
      driftU: 0.145 + (i % 4) * 0.015,
      riseV: 0.215 + (i % 3) * 0.02,
      startR: 0.011,
      endR: 0.056 + (i % 3) * 0.008,
      maxAlpha: 0.30,
      wobbleAmp: 0.009,
      wobbleFreq: 1.8 + (i % 3) * 0.35,
      color: "248, 240, 230",
    });
  }
  // Distant hillside cottage chimney
  for (let i = 0; i < 7; i++) {
    puffs.push({
      originU: 0.460,
      originV: 0.470,
      phase: i / 7,
      period: 9.2 + (i % 2) * 0.8,
      driftU: 0.062 + (i % 3) * 0.008,
      riseV: 0.088 + (i % 2) * 0.012,
      startR: 0.005,
      endR: 0.024 + (i % 2) * 0.004,
      maxAlpha: 0.24,
      wobbleAmp: 0.004,
      wobbleFreq: 1.6 + (i % 2) * 0.4,
      color: "250, 242, 232",
    });
  }
  return puffs;
}

const CLOUDS: ReadonlyArray<CloudWisp> = [
  { baseU: 0.08, v: 0.12, rx: 0.14, ry: 0.032, speed: 0.008, alpha: 0.14, tint: "255, 224, 198" },
  { baseU: 0.34, v: 0.09, rx: 0.18, ry: 0.036, speed: 0.006, alpha: 0.12, tint: "255, 212, 186" },
  { baseU: 0.62, v: 0.16, rx: 0.16, ry: 0.030, speed: 0.007, alpha: 0.13, tint: "245, 206, 202" },
  { baseU: 0.86, v: 0.22, rx: 0.14, ry: 0.028, speed: 0.009, alpha: 0.11, tint: "255, 220, 192" },
  { baseU: 0.22, v: 0.24, rx: 0.12, ry: 0.024, speed: 0.010, alpha: 0.12, tint: "255, 232, 204" },
];

function createWaterShimmers(): WaterShimmer[] {
  const shimmers: WaterShimmer[] = [];
  for (let i = 0; i < 12; i++) {
    shimmers.push({
      branch: "upper",
      phase: i / 12,
      speed: 0.14 + (i % 3) * 0.025,
      length: 0.014 + (i % 3) * 0.005,
      alpha: 0.28 + (i % 3) * 0.08,
      lateralOffset: ((i % 5) - 2) * 0.0038,
    });
  }
  for (let i = 0; i < 8; i++) {
    shimmers.push({
      branch: "lower",
      phase: i / 8,
      speed: 0.20 + (i % 3) * 0.03,
      length: 0.018 + (i % 3) * 0.006,
      alpha: 0.30 + (i % 2) * 0.10,
      lateralOffset: ((i % 5) - 2) * 0.0045,
    });
  }
  return shimmers;
}

const LEAVES: ReadonlyArray<FloatingLeaf> = [
  { startU: 0.10, startV: 0.34, speedU: 0.032, driftV: 0.020, phase: 0.0, size: 0.0055, flutterAmp: 0.016, flutterFreq: 1.4, spinSpeed: 1.9, color: "#c97a3a" },
  { startU: 0.42, startV: 0.28, speedU: 0.028, driftV: 0.024, phase: 1.8, size: 0.0050, flutterAmp: 0.018, flutterFreq: 1.2, spinSpeed: -1.6, color: "#d69244" },
  { startU: 0.54, startV: 0.40, speedU: 0.035, driftV: 0.018, phase: 3.1, size: 0.0060, flutterAmp: 0.014, flutterFreq: 1.6, spinSpeed: 2.2, color: "#b85d2e" },
  { startU: 0.68, startV: 0.31, speedU: 0.030, driftV: 0.022, phase: 4.4, size: 0.0052, flutterAmp: 0.015, flutterFreq: 1.5, spinSpeed: -2.0, color: "#d99d4c" },
  { startU: 0.24, startV: 0.58, speedU: 0.026, driftV: 0.015, phase: 2.3, size: 0.0048, flutterAmp: 0.012, flutterFreq: 1.3, spinSpeed: 1.5, color: "#c46e33" },
  { startU: 0.78, startV: 0.46, speedU: 0.034, driftV: 0.019, phase: 5.2, size: 0.0054, flutterAmp: 0.017, flutterFreq: 1.7, spinSpeed: 2.1, color: "#cb813d" },
];

const FIREFLIES: ReadonlyArray<Firefly> = [
  { u: 0.14, v: 0.68, driftAmpU: 0.014, driftAmpV: 0.010, phase: 0.2, pulseFreq: 1.6, moveFreq: 0.6, size: 0.0038 },
  { u: 0.23, v: 0.76, driftAmpU: 0.016, driftAmpV: 0.012, phase: 1.5, pulseFreq: 1.9, moveFreq: 0.5, size: 0.0032 },
  { u: 0.34, v: 0.80, driftAmpU: 0.012, driftAmpV: 0.009, phase: 2.8, pulseFreq: 1.4, moveFreq: 0.7, size: 0.0034 },
  { u: 0.51, v: 0.52, driftAmpU: 0.015, driftAmpV: 0.011, phase: 3.9, pulseFreq: 1.7, moveFreq: 0.55, size: 0.0036 },
  { u: 0.59, v: 0.45, driftAmpU: 0.013, driftAmpV: 0.010, phase: 0.9, pulseFreq: 2.1, moveFreq: 0.65, size: 0.0030 },
  { u: 0.75, v: 0.63, driftAmpU: 0.014, driftAmpV: 0.010, phase: 4.7, pulseFreq: 1.5, moveFreq: 0.6, size: 0.0034 },
  { u: 0.88, v: 0.48, driftAmpU: 0.015, driftAmpV: 0.012, phase: 5.5, pulseFreq: 1.8, moveFreq: 0.5, size: 0.0038 },
  { u: 0.47, v: 0.68, driftAmpU: 0.012, driftAmpV: 0.009, phase: 2.1, pulseFreq: 2.0, moveFreq: 0.75, size: 0.0028 },
  { u: 0.85, v: 0.66, driftAmpU: 0.013, driftAmpV: 0.009, phase: 3.2, pulseFreq: 1.65, moveFreq: 0.58, size: 0.0031 },
];

function samplePolyline(
  points: ReadonlyArray<readonly [number, number]>,
  t: number
): { u: number; v: number; tu: number; tv: number } {
  const segCount = points.length - 1;
  const scaled = Math.max(0, Math.min(1, t)) * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const [u0, v0] = points[idx];
  const [u1, v1] = points[idx + 1];
  const du = u1 - u0;
  const dv = v1 - v0;
  const len = Math.hypot(du, dv) || 1;
  return {
    u: u0 + du * localT,
    v: v0 + dv * localT,
    tu: du / len,
    tv: dv / len,
  };
}

interface TitleBackdropProps {
  animated?: boolean;
}

export function TitleBackdrop({ animated = true }: TitleBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const smokePuffs = createSmokePuffs();
    const waterShimmers = createWaterShimmers();
    const reduceMotion =
      !animated || (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

    const img = new Image();
    img.src = BG_SRC;

    let rafId: number | null = null;
    let width = 0;
    let height = 0;
    let disposed = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (timeSec: number) => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      if (!img.complete || img.naturalWidth === 0) return;

      // Exact CSS object-fit: cover projection
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const viewAspect = width / height;
      let drawW: number;
      let drawH: number;
      let drawX: number;
      let drawY: number;

      if (viewAspect > imgAspect) {
        drawW = width;
        drawH = width / imgAspect;
        drawX = 0;
        drawY = (height - drawH) * 0.5;
      } else {
        drawH = height;
        drawW = height * imgAspect;
        drawX = (width - drawW) * 0.5;
        drawY = 0;
      }

      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      if (reduceMotion) return;

      const toX = (u: number) => drawX + u * drawW;
      const toY = (v: number) => drawY + v * drawH;
      const scaleRef = Math.min(drawW, drawH);

      // 1. Drifting sunset cloud wisps (left -> right)
      ctx.save();
      for (const c of CLOUDS) {
        const u = ((c.baseU + timeSec * c.speed + 0.2) % 1.4) - 0.2;
        const cx = toX(u);
        const cy = toY(c.v);
        const rx = c.rx * drawW;
        const ry = c.ry * drawH;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
        grad.addColorStop(0, `rgba(${c.tint}, ${c.alpha})`);
        grad.addColorStop(0.55, `rgba(${c.tint}, ${c.alpha * 0.5})`);
        grad.addColorStop(1, `rgba(${c.tint}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // 2. Golden-hour sun glow & soft diagonal sun rays
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const sunX = toX(0.20);
      const sunY = toY(0.30);
      const sunPulse = 0.92 + 0.08 * Math.sin(timeSec * 0.45);
      const bloomR = drawW * 0.36 * sunPulse;
      const bloom = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, bloomR);
      bloom.addColorStop(0, "rgba(255, 226, 162, 0.24)");
      bloom.addColorStop(0.42, "rgba(255, 198, 130, 0.10)");
      bloom.addColorStop(1, "rgba(255, 180, 110, 0)");
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(sunX, sunY, bloomR, 0, Math.PI * 2);
      ctx.fill();

      for (const ray of SUN_RAYS) {
        const shimmer = 0.72 + 0.28 * Math.sin(timeSec * 0.38 + ray.phase);
        const angle = ray.angle + Math.sin(timeSec * 0.18 + ray.phase) * 0.02;
        const len = ray.length * drawW;
        const halfW = ray.width * scaleRef * 0.65;
        ctx.save();
        ctx.translate(sunX, sunY);
        ctx.rotate(angle);
        const rGrad = ctx.createLinearGradient(0, 0, len, 0);
        rGrad.addColorStop(0, `rgba(255, 234, 178, ${ray.alpha * shimmer})`);
        rGrad.addColorStop(0.55, `rgba(255, 212, 145, ${ray.alpha * 0.38 * shimmer})`);
        rGrad.addColorStop(1, "rgba(255, 200, 130, 0)");
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.moveTo(0, -halfW * 0.25);
        ctx.lineTo(len, -halfW);
        ctx.lineTo(len, halfW);
        ctx.lineTo(0, halfW * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // 3. Downstream water shimmer along both stream segments
      ctx.save();
      ctx.lineCap = "round";
      for (const s of waterShimmers) {
        const t = (s.phase + timeSec * s.speed) % 1;
        const fade = Math.sin(t * Math.PI);
        const path = s.branch === "upper" ? UPPER_STREAM : LOWER_STREAM;
        const pt = samplePolyline(path, t);
        const nx = -pt.tv;
        const ny = pt.tu;
        const u = pt.u + nx * s.lateralOffset;
        const v = pt.v + ny * s.lateralOffset;
        const x0 = toX(u - pt.tu * s.length * 0.5);
        const y0 = toY(v - pt.tv * s.length * 0.5);
        const x1 = toX(u + pt.tu * s.length * 0.5);
        const y1 = toY(v + pt.tv * s.length * 0.5);

        ctx.strokeStyle = `rgba(255, 246, 218, ${s.alpha * fade})`;
        ctx.lineWidth = Math.max(1.2, scaleRef * (s.branch === "upper" ? 0.0022 : 0.003));
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Rising chimney smoke (one-way upward & right, fading softly)
      ctx.save();
      for (const p of smokePuffs) {
        const life = (p.phase + timeSec / p.period) % 1;
        const ease = Math.pow(life, 0.85);
        const u = p.originU + p.driftU * ease + Math.sin(life * Math.PI * p.wobbleFreq + p.phase * 6.28) * p.wobbleAmp * life;
        const v = p.originV - p.riseV * ease;
        const r = (p.startR + (p.endR - p.startR) * Math.pow(life, 0.78)) * scaleRef;
        // Fade in quickly at the chimney lip, then dissipate gently
        const alpha = p.maxAlpha * Math.min(1, life * 4.5) * Math.pow(1 - life, 1.35);
        if (alpha <= 0.004) continue;

        const px = toX(u);
        const py = toY(v);
        const grad = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
        grad.addColorStop(0, `rgba(${p.color}, ${alpha})`);
        grad.addColorStop(0.55, `rgba(${p.color}, ${alpha * 0.45})`);
        grad.addColorStop(1, `rgba(${p.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Porch lantern & farmhouse hearth window glow
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (const light of HEARTH_LIGHTS) {
        const flicker =
          0.86 +
          0.10 * Math.sin(timeSec * 2.1 + light.phase) +
          0.04 * Math.sin(timeSec * 4.7 + light.phase * 1.9);
        const lx = toX(light.u);
        const ly = toY(light.v);
        const lr = light.r * scaleRef * (0.96 + 0.06 * flicker);
        const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
        grad.addColorStop(0, `rgba(255, 214, 118, ${light.baseAlpha * flicker})`);
        grad.addColorStop(0.5, `rgba(255, 168, 72, ${light.baseAlpha * 0.45 * flicker})`);
        grad.addColorStop(1, "rgba(255, 150, 50, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 6. Drifting autumn leaves (left -> right with soft flutter)
      ctx.save();
      for (const leaf of LEAVES) {
        const progress = (timeSec * leaf.speedU + leaf.startU) % 1.16 - 0.08;
        const vBase = (leaf.startV + (timeSec * leaf.driftV + leaf.phase * 0.07)) % 0.92;
        const u = progress;
        const v = Math.min(0.95, vBase + Math.sin(timeSec * leaf.flutterFreq + leaf.phase) * leaf.flutterAmp);
        const lx = toX(u);
        const ly = toY(v);
        const sz = leaf.size * scaleRef;
        const angle = timeSec * leaf.spinSpeed + leaf.phase;
        const edgeFade = Math.min(1, Math.min(progress + 0.08, 1.08 - progress) * 8);

        ctx.save();
        ctx.globalAlpha = 0.78 * Math.max(0, edgeFade);
        ctx.translate(lx, ly);
        ctx.rotate(angle);
        ctx.fillStyle = leaf.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, sz * 1.4, sz * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(84, 42, 18, 0.55)";
        ctx.lineWidth = Math.max(0.7, sz * 0.14);
        ctx.beginPath();
        ctx.moveTo(-sz * 1.3, 0);
        ctx.lineTo(sz * 1.3, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 7. Gentle pulsing warm fireflies
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (const f of FIREFLIES) {
        const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * f.pulseFreq + f.phase), 2);
        const u = f.u + Math.sin(timeSec * f.moveFreq + f.phase) * f.driftAmpU;
        const v = f.v + Math.cos(timeSec * f.moveFreq * 0.8 + f.phase * 1.3) * f.driftAmpV;
        const fx = toX(u);
        const fy = toY(v);
        const fr = f.size * scaleRef * 3.4;

        const grad = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
        grad.addColorStop(0, `rgba(255, 246, 178, ${0.85 * pulse})`);
        grad.addColorStop(0.35, `rgba(255, 212, 92, ${0.42 * pulse})`);
        grad.addColorStop(1, "rgba(255, 192, 64, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const startTime = performance.now();
    const tick = (now: number) => {
      if (disposed) return;
      drawFrame((now - startTime) * 0.001);
      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    resize();
    img.onload = () => {
      if (disposed) return;
      drawFrame(0);
    };
    window.addEventListener("resize", resize);
    if (reduceMotion) {
      drawFrame(0);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.removeEventListener("resize", resize);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [animated]);

  return (
    <div className="title-bg-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="title-bg-canvas" />
    </div>
  );
}
