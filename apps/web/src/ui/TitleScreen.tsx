import { useEffect, useState } from "react";
import { ENTRY_CONFIG, WALLET_INSTALL_META } from "../config/entryConfig.js";
import { gameRuntime, type HudSnapshot } from "../engine/gameRuntime.js";
import type { AuthSession } from "../net/apiClient.js";
import { detectWallets, shortWallet, signInWithWallet, type DetectedWallet, type WalletKind } from "../solana/walletClient.js";
import { TitleBackdrop } from "./TitleBackdrop.js";
import { WalletIcon } from "./WalletIcon.js";

const AMBIENT_STORAGE_KEY = "hearthcroft:ambientBackdrop";

interface TitleScreenProps {
  snap: HudSnapshot;
  onEnterWallet: (session: AuthSession) => void;
  onEnterGuest: () => void;
}

function PlayIcon() {
  return (
    <svg className="title-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7.5 4.8a1.5 1.5 0 0 1 2.26-1.29l10.5 6.2a1.5 1.5 0 0 1 0 2.58l-10.5 6.2A1.5 1.5 0 0 1 7.5 17.2V4.8Z" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg className="title-btn-icon gear" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 8.75a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M10.17 2.5a1.5 1.5 0 0 0-1.47 1.2l-.26 1.3a7.9 7.9 0 0 0-1.46.84l-1.25-.44a1.5 1.5 0 0 0-1.8.67l-1.83 3.16a1.5 1.5 0 0 0 .32 1.9l1 .86a7.8 7.8 0 0 0 0 1.68l-1 .86a1.5 1.5 0 0 0-.32 1.9l1.83 3.16a1.5 1.5 0 0 0 1.8.67l1.25-.44c.46.33.95.61 1.46.84l.26 1.3a1.5 1.5 0 0 0 1.47 1.2h3.66a1.5 1.5 0 0 0 1.47-1.2l.26-1.3c.51-.23 1-.51 1.46-.84l1.25.44a1.5 1.5 0 0 0 1.8-.67l1.83-3.16a1.5 1.5 0 0 0-.32-1.9l-1-.86a7.8 7.8 0 0 0 0-1.68l1-.86a1.5 1.5 0 0 0 .32-1.9l-1.83-3.16a1.5 1.5 0 0 0-1.8-.67l-1.25.44a7.9 7.9 0 0 0-1.46-.84l-.26-1.3a1.5 1.5 0 0 0-1.47-1.2h-3.66ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z"
      />
    </svg>
  );
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`title-toggle-switch ${checked ? "on" : "off"}`}
      onClick={onChange}
    >
      <span className="title-toggle-thumb" />
    </button>
  );
}

export function TitleScreen({ snap, onEnterWallet, onEnterGuest }: TitleScreenProps) {
  const [wallets, setWallets] = useState<DetectedWallet[]>(() => detectWallets());
  const [playMenuOpen, setPlayMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState<boolean>(ENTRY_CONFIG.requireWalletLogin && !snap.session);
  const [busyKind, setBusyKind] = useState<WalletKind | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ambientEnabled, setAmbientEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(AMBIENT_STORAGE_KEY) !== "false";
    } catch {
      return true;
    }
  });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => Boolean(document.fullscreenElement));

  // Re-detect wallet extensions once after mount in case extensions inject slightly late
  useEffect(() => {
    const t = window.setTimeout(() => setWallets(detectWallets()), 350);
    return () => window.clearTimeout(t);
  }, []);

  // Track fullscreen changes
  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  // Close settings modal or back out of play menu on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (settingsOpen) {
        setSettingsOpen(false);
      } else if (playMenuOpen && busyKind === null) {
        setPlayMenuOpen(false);
        setPickerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsOpen, playMenuOpen, busyKind]);

  const handleToggleAmbient = () => {
    setAmbientEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AMBIENT_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleToggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked or unsupported in embedded panes
    }
  };

  const handleWalletConnect = async (kind: WalletKind) => {
    gameRuntime.unlockAudio();
    setErrorMsg(null);
    setBusyKind(kind);
    try {
      const session = await signInWithWallet(kind, snap.playerName);
      onEnterWallet(session);
    } catch (err) {
      setErrorMsg((err as Error).message || "Wallet sign-in was cancelled.");
    } finally {
      setBusyKind(null);
    }
  };

  const handleContinueSignedIn = () => {
    if (!snap.session) return;
    gameRuntime.unlockAudio();
    onEnterWallet(snap.session);
  };

  const handleHeroPlay = () => {
    gameRuntime.unlockAudio();
    setErrorMsg(null);
    if (snap.session) {
      handleContinueSignedIn();
      return;
    }
    setWallets(detectWallets());
    setPlayMenuOpen(true);
    setPickerOpen(ENTRY_CONFIG.requireWalletLogin);
  };

  const handleGuestPlay = () => {
    gameRuntime.unlockAudio();
    onEnterGuest();
  };

  const handleDisconnect = () => {
    gameRuntime.unlockAudio();
    setErrorMsg(null);
    void gameRuntime.setSession(null);
    setPickerOpen(ENTRY_CONFIG.requireWalletLogin);
  };

  return (
    <div className="game-screen title-screen" onPointerDown={() => gameRuntime.unlockAudio()}>
      <TitleBackdrop animated={ambientEnabled} />
      <div className="title-scrim" />
      <div className="screen-motes" aria-hidden="true">
        <span className="mote m1" />
        <span className="mote m2" />
        <span className="mote m3" />
        <span className="mote m4" />
        <span className="mote m5" />
        <span className="mote m6" />
      </div>

      {/* Main left/center hero column aligned with the open golden sky */}
      <div className="title-layout">
        <div className="title-hero-col">
          {/* Pixel Art Title Emblem */}
          <div className="title-sign-wrap">
            <h1 className="title-logo-heading">
              <img
                src="/assets/branding/hearthcroft-logo-pixel-transparent.png"
                alt="Hearthcroft"
                className="title-logo-img"
              />
            </h1>
            <div className="title-ribbon">Wickstead Hollow</div>
          </div>

          {!playMenuOpen ? (
            <div className="title-landing-actions">
              <button
                type="button"
                className="title-play-hero"
                onClick={handleHeroPlay}
                disabled={busyKind !== null}
              >
                <span className="title-play-sheen" aria-hidden="true" />
                <PlayIcon />
                <span className="title-play-label">Play</span>
              </button>

              <button
                type="button"
                className="title-settings-btn"
                aria-expanded={settingsOpen}
                onClick={() => {
                  gameRuntime.unlockAudio();
                  setSettingsOpen((v) => !v);
                }}
              >
                <GearIcon />
                <span>Settings</span>
              </button>
            </div>
          ) : (
            /* Walnut-framed Parchment Entry Mode Card */
            <div className="title-menu-card">
              <div className="title-mode-header">
                <span className="title-mode-title">Choose Mode</span>
                <button
                  type="button"
                  className="title-back-btn"
                  disabled={busyKind !== null}
                  onClick={() => {
                    setErrorMsg(null);
                    setPlayMenuOpen(false);
                    setPickerOpen(false);
                  }}
                >
                  ← Back
                </button>
              </div>

              {snap.session ? (
                <div className="title-menu-stack">
                  <div className="title-account-chip">
                    <div className="title-account-row">
                      <span className="title-wallet-badge">
                        {shortWallet(snap.session.walletPubkey)}
                      </span>
                      {snap.session.demoMode && <span className="title-tag-demo">Demo</span>}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="title-cta primary"
                    onClick={handleContinueSignedIn}
                    disabled={busyKind !== null}
                  >
                    <span className="title-cta-main">▶ Play</span>
                  </button>

                  <div className="title-inline-actions">
                    <button
                      type="button"
                      className="title-mini-btn"
                      onClick={() => {
                        setErrorMsg(null);
                        setWallets(detectWallets());
                        setPickerOpen((v) => !v);
                      }}
                    >
                      {pickerOpen ? "Hide" : "Switch Wallet"}
                    </button>
                    <button type="button" className="title-mini-btn danger" onClick={handleDisconnect}>
                      Disconnect
                    </button>
                  </div>
                </div>
              ) : !ENTRY_CONFIG.requireWalletLogin ? (
                <div className="title-menu-stack">
                  <button
                    type="button"
                    className="title-cta primary"
                    onClick={() => {
                      setErrorMsg(null);
                      setWallets(detectWallets());
                      setPickerOpen((v) => !v);
                    }}
                    disabled={busyKind !== null}
                  >
                    <span className="title-cta-main">Connect Wallet</span>
                  </button>
                </div>
              ) : null}

              {/* Solana Wallet Picker */}
              {pickerOpen && (
                <div className="title-wallet-picker">
                  {!snap.session && ENTRY_CONFIG.requireWalletLogin && (
                    <div className="title-picker-heading">Connect Wallet</div>
                  )}

                  <div className="title-wallet-list">
                    {wallets.map((w) => {
                      const isBusy = busyKind === w.kind;
                      if (w.installed) {
                        return (
                          <button
                            key={w.kind}
                            type="button"
                            className="title-wallet-row detected"
                            disabled={busyKind !== null}
                            onClick={() => void handleWalletConnect(w.kind)}
                          >
                            <span className="title-wallet-identity">
                              <WalletIcon kind={w.kind} size={22} />
                              <span className="title-wallet-name">{w.label}</span>
                            </span>
                            <span className="title-wallet-status ok">
                              {isBusy ? "Signing…" : "Connect"}
                            </span>
                          </button>
                        );
                      }
                      const installUrl =
                        w.kind !== "injected" ? WALLET_INSTALL_META[w.kind].installUrl : "#";
                      return (
                        <a
                          key={w.kind}
                          className="title-wallet-row missing"
                          href={installUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span className="title-wallet-identity">
                            <WalletIcon kind={w.kind} size={22} />
                            <span className="title-wallet-name">{w.label}</span>
                          </span>
                          <span className="title-wallet-status install">Install ↗</span>
                        </a>
                      );
                    })}
                  </div>

                  {ENTRY_CONFIG.allowDemoWallet && (
                    <button
                      type="button"
                      className="title-demo-btn"
                      disabled={busyKind !== null}
                      onClick={() => void handleWalletConnect("demo")}
                    >
                      {busyKind === "demo" ? "Connecting…" : "Demo Wallet"}
                    </button>
                  )}
                </div>
              )}

              {errorMsg && <div className="title-error-banner">{errorMsg}</div>}

              {/* Guest Trial (hidden when VITE_REQUIRE_WALLET_LOGIN=true) */}
              {!snap.session && !ENTRY_CONFIG.requireWalletLogin && (
                <button
                  type="button"
                  className="title-cta secondary"
                  disabled={busyKind !== null}
                  onClick={handleGuestPlay}
                >
                  <span className="title-cta-main">
                    {snap.hasLocalSave ? "Continue Offline" : "Play Offline"}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Carved-Oak Settings Modal */}
      {settingsOpen && (
        <div className="title-settings-backdrop" onClick={() => setSettingsOpen(false)}>
          <div
            className="title-settings-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Game Settings"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="title-settings-header">
              <div className="title-settings-title">
                <GearIcon />
                <span>Settings</span>
              </div>
              <button
                type="button"
                className="title-settings-close"
                aria-label="Close Settings"
                onClick={() => setSettingsOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="title-settings-body">
              {/* Audio Section */}
              <div className="title-settings-section">
                <div className="title-section-label">Audio</div>

                <div className="title-setting-group">
                  <div className="title-setting-row">
                    <div className="title-setting-info">
                      <span className="title-setting-name">Music</span>
                      <span className="title-setting-desc">Background soundtrack</span>
                    </div>
                    <ToggleSwitch
                      checked={snap.musicEnabled}
                      label="Toggle Music"
                      onChange={() => {
                        gameRuntime.unlockAudio();
                        gameRuntime.toggleMusic();
                      }}
                    />
                  </div>
                  <label className="title-slider-row">
                    <span className="title-slider-label">Music Volume</span>
                    <input
                      type="range"
                      className="title-volume-slider"
                      min={0}
                      max={100}
                      value={Math.round(snap.musicVolume * 100)}
                      onChange={(e) => {
                        gameRuntime.unlockAudio();
                        gameRuntime.setMusicVolume(Number(e.target.value) / 100);
                      }}
                    />
                    <span className="title-slider-value">{Math.round(snap.musicVolume * 100)}%</span>
                  </label>
                </div>

                <div className="title-setting-group">
                  <div className="title-setting-row">
                    <div className="title-setting-info">
                      <span className="title-setting-name">Sound Effects</span>
                      <span className="title-setting-desc">Tools, footsteps &amp; UI chimes</span>
                    </div>
                    <ToggleSwitch
                      checked={!snap.muted}
                      label="Toggle Sound Effects"
                      onChange={() => {
                        gameRuntime.unlockAudio();
                        gameRuntime.toggleMute();
                      }}
                    />
                  </div>
                  <label className="title-slider-row">
                    <span className="title-slider-label">SFX Volume</span>
                    <input
                      type="range"
                      className="title-volume-slider"
                      min={0}
                      max={100}
                      value={Math.round(snap.sfxVolume * 100)}
                      onChange={(e) => {
                        gameRuntime.unlockAudio();
                        gameRuntime.setSfxVolume(Number(e.target.value) / 100);
                      }}
                    />
                    <span className="title-slider-value">{Math.round(snap.sfxVolume * 100)}%</span>
                  </label>
                </div>
              </div>

              {/* Gameplay Section */}
              <div className="title-settings-section">
                <div className="title-section-label">Gameplay</div>

                <div className="title-setting-row">
                  <div className="title-setting-info">
                    <span className="title-setting-name">Auto-Run</span>
                    <span className="title-setting-desc">Run by default; hold Shift to walk</span>
                  </div>
                  <ToggleSwitch
                    checked={snap.autoRun}
                    label="Toggle Auto-Run"
                    onChange={() => gameRuntime.setAutoRun(!snap.autoRun)}
                  />
                </div>

                <div className="title-setting-row">
                  <div className="title-setting-info">
                    <span className="title-setting-name">Touch D-Pad</span>
                    <span className="title-setting-desc">On-screen directional pad &amp; buttons</span>
                  </div>
                  <ToggleSwitch
                    checked={snap.showTouchControls}
                    label="Toggle Touch D-Pad"
                    onChange={() => gameRuntime.setTouchControlsVisible(!snap.showTouchControls)}
                  />
                </div>
              </div>

              {/* Display Section */}
              <div className="title-settings-section">
                <div className="title-section-label">Display</div>

                <div className="title-setting-row">
                  <div className="title-setting-info">
                    <span className="title-setting-name">Ambient Motion</span>
                    <span className="title-setting-desc">Chimney smoke, sun rays &amp; fireflies</span>
                  </div>
                  <ToggleSwitch
                    checked={ambientEnabled}
                    label="Toggle Ambient Motion"
                    onChange={handleToggleAmbient}
                  />
                </div>

                <div className="title-setting-row">
                  <div className="title-setting-info">
                    <span className="title-setting-name">Fullscreen</span>
                    <span className="title-setting-desc">Expand the game to fill your screen</span>
                  </div>
                  <ToggleSwitch
                    checked={isFullscreen}
                    label="Toggle Fullscreen"
                    onChange={() => void handleToggleFullscreen()}
                  />
                </div>
              </div>
            </div>

            <div className="title-settings-footer">
              <div className="title-settings-status">
                <span className={`title-status-dot ${snap.serverOnline ? "online" : "offline"}`} />
                <span>{snap.serverOnline ? "Server Online" : "Server Offline"}</span>
              </div>

              <div className="title-settings-footer-actions">
                {snap.session && (
                  <button type="button" className="title-mini-btn danger" onClick={handleDisconnect}>
                    Disconnect
                  </button>
                )}
                <button
                  type="button"
                  className="title-done-btn"
                  onClick={() => setSettingsOpen(false)}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
