import { useEffect, useState } from "react";
import { LOADING_TIPS } from "../config/entryConfig.js";

interface LoadingScreenProps {
  progress: number;
  label: string;
  subtitle?: string;
  fadingOut?: boolean;
}

export function LoadingScreen({ progress, label, subtitle, fadingOut = false }: LoadingScreenProps) {
  const [tipIdx, setTipIdx] = useState(() => Math.floor(Math.random() * LOADING_TIPS.length));

  useEffect(() => {
    const id = window.setInterval(() => {
      setTipIdx((prev) => (prev + 1) % LOADING_TIPS.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, []);

  const clampedPct = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      className={`game-screen loading-screen ${fadingOut ? "is-fading-out" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={`Loading Hearthcroft: ${clampedPct}%`}
    >
      <div className="loading-bg-layer" />
      <div className="loading-vignette" />
      <div className="screen-motes" aria-hidden="true">
        <span className="mote m1" />
        <span className="mote m2" />
        <span className="mote m3" />
        <span className="mote m4" />
        <span className="mote m5" />
        <span className="mote m6" />
      </div>

      <div className="loading-top-brand">
        <div className="loading-crest">
          <img
            src="/assets/branding/hearthcroft-icon-pixel-transparent.png"
            alt=""
            className="loading-crest-icon"
            aria-hidden="true"
          />
          <div className="loading-crest-text">
            <span className="loading-crest-title">HEARTHCROFT</span>
            <span className="loading-crest-sub">Wickstead Hollow</span>
          </div>
        </div>
        {subtitle && <div className="loading-mode-pill">{subtitle}</div>}
      </div>

      <div className="loading-bottom-dock">
        <div className="loading-panel">
          <div className="loading-status-row">
            <span className="loading-status-text">{label}</span>
            <span className="loading-status-pct">{clampedPct}%</span>
          </div>

          <div className="loading-bar-track" aria-hidden="true">
            <div className="loading-bar-fill" style={{ width: `${clampedPct}%` }}>
              <span className="loading-bar-shine" />
            </div>
          </div>

          <div className="loading-tip-row">
            <span className="loading-tip-badge">TIP</span>
            <span className="loading-tip-text">{LOADING_TIPS[tipIdx]}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
