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
        <button className="touch-action-btn" onClick={(e) => gameRuntime.triggerPrimaryAction(e.timeStamp)}>
          Act
        </button>
      </div>
    </>
  );
}
