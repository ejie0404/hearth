import { memo, useEffect, useRef } from "react";
import { gameRuntime } from "../engine/gameRuntime.js";

const FALLBACK_GLYPH: Record<string, string> = {
  "tool:hoe": "⛏️",
  "tool:water": "💧",
  "tool:sickle": "🌾",
  "tool:axe": "🪓",
  "tool:pick": "⚒️",
  "tool:rod": "🎣",
  "tool:seed": "🌱",
  lantern: "🏮",
  wood: "🪵",
  stone: "🪨",
  fodder: "🌾",
};

interface LastDrawnSprite {
  canvas: HTMLCanvasElement;
  img: HTMLImageElement | HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  itemId: string;
  size: number;
}

export const SpriteIcon = memo(function SpriteIcon({
  itemId,
  size = 24,
  ready = true,
  className,
}: {
  itemId: string;
  size?: number;
  ready?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const lastDrawnRef = useRef<LastDrawnSprite | null>(null);
  const iconData = ready ? gameRuntime.getItemIconData(itemId) : null;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !iconData) {
      lastDrawnRef.current = null;
      return;
    }

    const { img, frame } = iconData;
    const prev = lastDrawnRef.current;
    if (
      prev &&
      prev.canvas === canvas &&
      prev.img === img &&
      prev.x === frame.x &&
      prev.y === frame.y &&
      prev.w === frame.w &&
      prev.h === frame.h &&
      prev.itemId === itemId &&
      prev.size === size
    ) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    const scale = Math.min(canvas.width / frame.w, canvas.height / frame.h);
    const dw = Math.max(1, Math.round(frame.w * scale));
    const dh = Math.max(1, Math.round(frame.h * scale));
    const dx = Math.floor((canvas.width - dw) / 2);
    const dy = Math.floor((canvas.height - dh) / 2);

    ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, dx, dy, dw, dh);

    if (itemId.startsWith("seed:")) {
      const badgeSize = Math.max(4, Math.round(canvas.width * 0.28));
      const bx = canvas.width - badgeSize - 1;
      const by = canvas.height - badgeSize - 1;
      ctx.fillStyle = "#3b2313";
      ctx.fillRect(bx - 1, by - 1, badgeSize + 2, badgeSize + 2);
      ctx.fillStyle = "#ebd08f";
      ctx.fillRect(bx, by, badgeSize, badgeSize);
      ctx.fillStyle = "#5aa846";
      ctx.fillRect(bx + 1, by + 1, Math.max(1, badgeSize - 2), Math.max(1, badgeSize - 2));
    }

    lastDrawnRef.current = {
      canvas,
      img,
      x: frame.x,
      y: frame.y,
      w: frame.w,
      h: frame.h,
      itemId,
      size,
    };
  }, [iconData, itemId, size, ready]);

  if (!iconData) {
    return (
      <span
        className={className}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: size,
          height: size,
          fontSize: Math.max(12, Math.round(size * 0.72)),
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        {FALLBACK_GLYPH[itemId] || (itemId.startsWith("seed:") ? "🌱" : "📦")}
      </span>
    );
  }

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className={className}
      style={{
        width: size,
        height: size,
        imageRendering: "pixelated",
        display: "block",
        flexShrink: 0,
      }}
    />
  );
});
