import { memo, useEffect, useRef, useState, type PointerEvent } from "react";
import { gameRuntime, type HudSnapshot } from "../engine/gameRuntime.js";

type DpadDir = "up" | "down" | "left" | "right" | null;

export const TouchControls = memo(function TouchControls({ snap }: { snap: HudSnapshot }) {
  const [activeDir, setActiveDir] = useState<DpadDir>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const hidden = !snap.showTouchControls || Boolean(snap.activeModal || snap.dialogue || snap.needsCharCreator);

  useEffect(() => {
    if (hidden && (activeDir !== null || activePointerIdRef.current !== null)) {
      activePointerIdRef.current = null;
      setActiveDir(null);
      gameRuntime.setTouchMove(0, 0);
    }
  }, [hidden, activeDir]);

  if (hidden) return null;

  const updateDpadFromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const deadzone = Math.max(10, Math.min(rect.width, rect.height) * 0.1);

    if (Math.hypot(dx, dy) < deadzone) {
      setActiveDir(null);
      gameRuntime.setTouchMove(0, 0);
      return;
    }

    let nextDir: Exclude<DpadDir, null>;
    let mx = 0;
    let my = 0;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx < 0) {
        nextDir = "left";
        mx = -1;
      } else {
        nextDir = "right";
        mx = 1;
      }
    } else if (dy < 0) {
      nextDir = "up";
      my = -1;
    } else {
      nextDir = "down";
      my = 1;
    }

    setActiveDir(nextDir);
    gameRuntime.setTouchMove(mx, my);
  };

  const handleDpadPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported in the current environment
    }
    updateDpadFromPointer(e);
  };

  const handleDpadPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateDpadFromPointer(e);
  };

  const clearDpad = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    if (e.type === "pointerup" || e.type === "pointercancel") {
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors when capture was already lost
      }
    }
    activePointerIdRef.current = null;
    setActiveDir(null);
    gameRuntime.setTouchMove(0, 0);
  };

  return (
    <>
      <div
        className="touch-dpad"
        role="group"
        aria-label="Movement D-Pad"
        style={{ touchAction: "none" }}
        onPointerDown={handleDpadPointerDown}
        onPointerMove={handleDpadPointerMove}
        onPointerUp={clearDpad}
        onPointerCancel={clearDpad}
        onLostPointerCapture={clearDpad}
      >
        <div />
        <button
          type="button"
          aria-label="Move Up"
          className={`touch-btn ${activeDir === "up" ? "active" : ""}`}
          style={{ touchAction: "none" }}
        >
          ▲
        </button>
        <div />
        <button
          type="button"
          aria-label="Move Left"
          className={`touch-btn ${activeDir === "left" ? "active" : ""}`}
          style={{ touchAction: "none" }}
        >
          ◀
        </button>
        <div />
        <button
          type="button"
          aria-label="Move Right"
          className={`touch-btn ${activeDir === "right" ? "active" : ""}`}
          style={{ touchAction: "none" }}
        >
          ▶
        </button>
        <div />
        <button
          type="button"
          aria-label="Move Down"
          className={`touch-btn ${activeDir === "down" ? "active" : ""}`}
          style={{ touchAction: "none" }}
        >
          ▼
        </button>
        <div />
      </div>

      <div className="touch-action-wrap" style={{ touchAction: "none" }}>
        <button
          type="button"
          className="touch-btn"
          style={{
            touchAction: "none",
            padding: "6px 10px",
            fontSize: 12,
            background: snap.mobileRunning ? "#ffe17d" : "rgba(248, 236, 213, 0.85)",
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            gameRuntime.toggleMobileRun();
          }}
        >
          {snap.mobileRunning ? "🏃 Run: ON" : "🚶 Walk"}
        </button>
        {/* Use onPointerDown for zero-delay responsiveness on 45ms–310ms fishing combo windows */}
        <button
          type="button"
          className="touch-action-btn"
          style={{ touchAction: "none" }}
          onPointerDown={(e) => {
            e.preventDefault();
            gameRuntime.triggerPrimaryAction(e.timeStamp, true);
          }}
        >
          Act
        </button>
      </div>
    </>
  );
});
