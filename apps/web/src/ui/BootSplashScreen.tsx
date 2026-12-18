interface BootSplashScreenProps {
  progress: number;
  fadingOut?: boolean;
}

export function BootSplashScreen({ progress, fadingOut = false }: BootSplashScreenProps) {
  const clampedPct = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      className={`game-screen boot-splash ${fadingOut ? "is-fading-out" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={`Starting Hearthcroft: ${clampedPct}%`}
    >
      <div className="boot-splash-glow" aria-hidden="true" />

      <div className="boot-splash-center">
        <img
          src="/assets/branding/hearthcroft-logo-pixel-transparent.png"
          alt="Hearthcroft"
          className="boot-splash-logo"
        />

        <div className="boot-bar-track" aria-hidden="true">
          <div className="boot-bar-fill" style={{ width: `${clampedPct}%` }} />
        </div>

        <div className="boot-status-row">
          <span>
            Loading
            <span className="boot-dots" aria-hidden="true">
              <span className="boot-dot" />
              <span className="boot-dot" />
              <span className="boot-dot" />
            </span>
          </span>
          <span className="boot-status-pct">{clampedPct}%</span>
        </div>
      </div>
    </div>
  );
}
