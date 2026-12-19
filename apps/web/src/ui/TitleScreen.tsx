import { useEffect, useState } from "react";
import { ENTRY_CONFIG, WALLET_INSTALL_META } from "../config/entryConfig.js";
import { gameRuntime, type HudSnapshot } from "../engine/gameRuntime.js";
import type { AuthSession } from "../net/apiClient.js";
import { detectWallets, shortWallet, signInWithWallet, type DetectedWallet, type WalletKind } from "../solana/walletClient.js";
import { WalletIcon } from "./WalletIcon.js";

interface TitleScreenProps {
  snap: HudSnapshot;
  onEnterWallet: (session: AuthSession) => void;
  onEnterGuest: () => void;
}

export function TitleScreen({ snap, onEnterWallet, onEnterGuest }: TitleScreenProps) {
  const [wallets, setWallets] = useState<DetectedWallet[]>(() => detectWallets());
  const [pickerOpen, setPickerOpen] = useState<boolean>(ENTRY_CONFIG.requireWalletLogin && !snap.session);
  const [busyKind, setBusyKind] = useState<WalletKind | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Re-detect wallet extensions once after mount in case extensions inject slightly late
  useEffect(() => {
    const t = window.setTimeout(() => setWallets(detectWallets()), 350);
    return () => window.clearTimeout(t);
  }, []);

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
      <div className="title-bg-layer" />
      <div className="title-scrim" />
      <div className="screen-motes" aria-hidden="true">
        <span className="mote m1" />
        <span className="mote m2" />
        <span className="mote m3" />
        <span className="mote m4" />
        <span className="mote m5" />
        <span className="mote m6" />
      </div>

      {/* Top-right status & audio */}
      <div className="title-top-bar">
        <div className="title-status-pill">
          <span className={`title-status-dot ${snap.serverOnline ? "online" : "offline"}`} />
          <span>{snap.serverOnline ? "Online" : "Offline"}</span>
        </div>

        <button
          type="button"
          className="title-audio-btn"
          onClick={() => {
            gameRuntime.unlockAudio();
            gameRuntime.toggleMusic();
          }}
          aria-label={snap.musicEnabled ? "Mute Music" : "Unmute Music"}
          title={snap.musicEnabled ? "Mute Music" : "Unmute Music"}
        >
          {snap.musicEnabled ? "🎵" : "🔇"}
        </button>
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

          {/* Minimal Walnut-framed Parchment Entry Menu */}
          <div className="title-menu-card">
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
        </div>
      </div>
    </div>
  );
}
