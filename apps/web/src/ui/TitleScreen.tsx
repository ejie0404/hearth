import { useEffect, useState } from "react";
import { ENTRY_CONFIG, WALLET_INSTALL_META } from "../config/entryConfig.js";
import { gameRuntime, type HudSnapshot } from "../engine/gameRuntime.js";
import type { AuthSession } from "../net/apiClient.js";
import { detectWallets, shortWallet, signInWithWallet, type DetectedWallet, type WalletKind } from "../solana/walletClient.js";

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

  const installedCount = wallets.filter((w) => w.installed).length;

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

      {/* Top-right world & audio bar */}
      <div className="title-top-bar">
        <div className="title-status-pill" title="Live global Wickstead Hollow calendar">
          <span>
            {snap.seasonName} · Year {snap.year}
          </span>
          <span className="title-status-sep">·</span>
          <span className={`title-status-dot ${snap.serverOnline ? "online" : "offline"}`} />
          <span>{snap.serverOnline ? "Online" : "Local"}</span>
        </div>

        <button
          type="button"
          className="title-audio-btn"
          onClick={() => {
            gameRuntime.unlockAudio();
            gameRuntime.toggleMusic();
          }}
          title={snap.musicEnabled ? "Mute Background Music" : "Play Background Music"}
        >
          {snap.musicEnabled ? "🎵 Music: On" : "🔇 Music: Off"}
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

          {/* Walnut-framed Parchment Entry Menu */}
          <div className="title-menu-card">
            {snap.session ? (
              <div className="title-menu-stack">
                <div className="title-account-chip">
                  <div className="title-account-row">
                    <span className="title-wallet-badge">
                      🔗 {shortWallet(snap.session.walletPubkey)}
                    </span>
                    {snap.session.demoMode && <span className="title-tag-demo">Devnet Demo</span>}
                  </div>
                  <div className="title-account-meta">
                    <strong>{snap.session.displayName || snap.playerName}</strong>
                    <span>· {snap.activeFarmLabel}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="title-cta primary"
                  onClick={handleContinueSignedIn}
                  disabled={busyKind !== null}
                >
                  <span className="title-cta-main">▶ Continue Homestead</span>
                  <span className="title-cta-sub">
                    Resume your synced Solana estate in {snap.seasonName} Year {snap.year}
                  </span>
                </button>

                <div className="title-inline-actions">
                  <button
                    type="button"
                    className="title-mini-btn"
                    onClick={() => {
                      setErrorMsg(null);
                      setPickerOpen((v) => !v);
                    }}
                  >
                    {pickerOpen ? "Hide Wallets" : "Switch Solana Wallet"}
                  </button>
                  <button type="button" className="title-mini-btn danger" onClick={handleDisconnect}>
                    Disconnect
                  </button>
                </div>
              </div>
            ) : (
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
                  <span className="title-cta-main">
                    🔗 {pickerOpen ? "Choose a Solana Wallet" : "Connect Solana Wallet"}
                  </span>
                  <span className="title-cta-sub">
                    Cloud save · Earn $HEARTH · P2P Market &amp; Land Rentals
                  </span>
                </button>
              </div>
            )}

            {/* Inline Solana Wallet Picker */}
            {pickerOpen && (
              <div className="title-wallet-picker">
                <div className="title-picker-note">
                  🛡️ Free Sign-In With Solana (SIWS) signature · No gas fee
                </div>

                <div className="title-wallet-list">
                  {wallets.map((w) => {
                    const meta = WALLET_INSTALL_META[w.kind];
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
                          <span className="title-wallet-name">{meta.label}</span>
                          <span className="title-wallet-status ok">
                            {isBusy ? "Signing…" : "Detected ✓"}
                          </span>
                        </button>
                      );
                    }
                    return (
                      <a
                        key={w.kind}
                        className="title-wallet-row missing"
                        href={meta.installUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span className="title-wallet-name">{meta.label}</span>
                        <span className="title-wallet-status install">Install ↗</span>
                      </a>
                    );
                  })}
                </div>

                {installedCount === 0 && (
                  <div className="title-no-wallet-hint">
                    No Solana wallet extension detected yet — install Phantom, Solflare, or Backpack above
                    {ENTRY_CONFIG.allowDemoWallet ? ", or try the 1-Click Devnet Demo below." : "."}
                  </div>
                )}

                {ENTRY_CONFIG.allowDemoWallet && (
                  <button
                    type="button"
                    className="title-demo-btn"
                    disabled={busyKind !== null}
                    onClick={() => void handleWalletConnect("demo")}
                  >
                    {busyKind === "demo"
                      ? "Creating Devnet Demo Wallet…"
                      : "⚡ 1-Click Devnet Demo Wallet (Testing)"}
                  </button>
                )}
              </div>
            )}

            {errorMsg && <div className="title-error-banner">{errorMsg}</div>}

            {/* Option A: Guest Trial (automatically hidden when VITE_REQUIRE_WALLET_LOGIN=true) */}
            {!snap.session && !ENTRY_CONFIG.requireWalletLogin && (
              <>
                <div className="title-divider">
                  <span>or try offline</span>
                </div>
                <button
                  type="button"
                  className="title-cta secondary"
                  disabled={busyKind !== null}
                  onClick={handleGuestPlay}
                >
                  <span className="title-cta-main">
                    🌱 {snap.hasLocalSave ? "Continue Guest Farm (Local)" : "Try as Guest (Offline)"}
                  </span>
                  <span className="title-cta-sub">
                    Browser save only · Connect a Solana wallet anytime to trade &amp; earn
                  </span>
                </button>
              </>
            )}

            {/* Option B Production notice */}
            {!snap.session && ENTRY_CONFIG.requireWalletLogin && (
              <div className="title-prod-note">
                A Solana wallet (Phantom, Solflare, or Backpack) is required to enter Wickstead Hollow.
              </div>
            )}

            <div className="title-card-footer">
              <span>WASD / Arrows · Space / E to Interact</span>
              <span>·</span>
              <span>{ENTRY_CONFIG.requireWalletLogin ? "Wallet Login" : "Solana Devnet"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
