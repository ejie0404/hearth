import { gameRuntime, type HudSnapshot } from "../engine/gameRuntime.js";

export function TouchControls({ snap }: { snap: HudSnapshot }) {
  if (!snap.showTouchControls || snap.activeModal || snap.dialogue) return null;

  const hold = (dx: number, dy: number) => () => gameRuntime.setTouchMove(dx, dy);
  const release = () => gameRuntime.setTouchMove(0, 0);

  return (
    <>
      <div className="touch-dpad">
        <div />
        <button
          className="touch-btn"
          onPointerDown={hold(0, -1)}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={release}
        >
          ▲
        </button>
        <div />
        <button
          className="touch-btn"
          onPointerDown={hold(-1, 0)}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={release}
        >
          ◀
        </button>
        <div />
        <button
          className="touch-btn"
          onPointerDown={hold(1, 0)}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={release}
        >
          ▶
        </button>
        <div />
        <button
          className="touch-btn"
          onPointerDown={hold(0, 1)}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={release}
        >
          ▼
        </button>
        <div />
      </div>

      <div className="touch-action-wrap">
        <button
          className={`touch-btn`}
          style={{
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
          className="touch-action-btn"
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
}
