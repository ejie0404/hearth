import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ENTRY_CONFIG } from "./config/entryConfig.js";
import { gameRuntime } from "./engine/gameRuntime.js";
import type { AuthSession } from "./net/apiClient.js";
import { DialogueOverlay } from "./ui/DialogueOverlay.js";
import { HudOverlay } from "./ui/HudOverlay.js";
import { BootSplashScreen } from "./ui/BootSplashScreen.js";
import { LoadingScreen } from "./ui/LoadingScreen.js";
import { TitleScreen } from "./ui/TitleScreen.js";
import { TouchControls } from "./ui/TouchControls.js";
import {
  BagModal,
  CalendarModal,
  CharCreatorModal,
  CookingModal,
  FriendsModal,
  LivestockModal,
  MineElevatorModal,
  SettingsModal,
  SleepModal,
  WorldMapModal,
} from "./ui/modals/CoreModals.js";
import { ShopModal } from "./ui/modals/ShopModal.js";
import { MarketModal, RentalsModal, WalletBridgeModal } from "./ui/modals/Web3Modals.js";

const subscribe = (cb: () => void) => gameRuntime.subscribe(cb);
const getSnapshot = () => gameRuntime.getSnapshot();

type EntryStage = "boot" | "title" | "entering" | "playing";

interface EnterOverlayState {
  progress: number;
  label: string;
  subtitle: string;
  fadingOut: boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const BOOT_LOAD_DURATION_MS = 3600;
const ENTER_LOAD_DURATION_MS = 6400;
const LOAD_TICK_MS = 80;

interface LoadMilestone {
  at: number;
  label: string;
}

const WALLET_ENTER_MILESTONES: readonly LoadMilestone[] = [
  { at: 0, label: "Verifying Solana homestead…" },
  { at: 24, label: "Fetching estate deed & season ledger…" },
  { at: 48, label: "Syncing fields, mailbox & season rewards…" },
  { at: 74, label: "Waking farm animals & villagers…" },
  { at: 92, label: "Unlocking your farmhouse door…" },
  { at: 100, label: "Welcome to Wickstead Hollow!" },
];

const GUEST_ENTER_MILESTONES: readonly LoadMilestone[] = [
  { at: 0, label: "Preparing your Wickstead homestead…" },
  { at: 26, label: "Sweeping the farmhouse porch…" },
  { at: 50, label: "Watering the morning crops…" },
  { at: 74, label: "Feeding Daisy, Maple & the flock…" },
  { at: 92, label: "Opening the homestead gate…" },
  { at: 100, label: "Stepping into Wickstead Hollow!" },
];

const PROGRESS_KNOTS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0.22, 0.34],
  [0.36, 0.38],
  [0.62, 0.76],
  [0.78, 0.81],
  [1, 1],
];

function organicLoadCurve(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  for (let i = 1; i < PROGRESS_KNOTS.length; i++) {
    const [t0, y0] = PROGRESS_KNOTS[i - 1]!;
    const [t1, y1] = PROGRESS_KNOTS[i]!;
    if (clamped <= t1) {
      const local = (clamped - t0) / (t1 - t0);
      const eased = local * local * (3 - 2 * local);
      return y0 + (y1 - y0) * eased;
    }
  }
  return 1;
}

function milestoneLabelFor(pct: number, milestones: readonly LoadMilestone[]): string {
  let label = milestones[0]?.label ?? "Loading…";
  for (const m of milestones) {
    if (pct >= m.at) label = m.label;
  }
  return label;
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mountedAtRef = useRef<number>(performance.now());
  const readyRef = useRef<boolean>(false);
  const enteringRef = useRef<boolean>(false);

  const snap = useSyncExternalStore(subscribe, getSnapshot);
  readyRef.current = snap.ready;

  const [stage, setStage] = useState<EntryStage>("boot");
  const [bootProgress, setBootProgress] = useState<number>(0);
  const [bootFading, setBootFading] = useState(false);
  const [enterState, setEnterState] = useState<EnterOverlayState>({
    progress: 0,
    label: "Opening Wickstead Hollow…",
    subtitle: "",
    fadingOut: false,
  });

  useEffect(() => {
    void gameRuntime.init();
    const titleBgPreload = new Image();
    titleBgPreload.src = "/assets/screens/title_bg.jpg?v=2";
    const loadingBgPreload = new Image();
    loadingBgPreload.src = "/assets/screens/loading_bg.jpg";
    return () => gameRuntime.destroy();
  }, []);

  useEffect(() => {
    gameRuntime.attachCanvas(canvasRef.current);
    return () => gameRuntime.attachCanvas(null);
  }, []);

  // Simple Boot Splash -> Title / Login Screen once initial assets finish loading
  useEffect(() => {
    if (stage !== "boot") return;
    let cancelled = false;
    let settleTimer: number | undefined;
    let fadeTimer: number | undefined;
    let finishing = false;
    const startedAt = mountedAtRef.current;

    const tick = () => {
      if (cancelled || finishing) return;
      const t = Math.min(1, (performance.now() - startedAt) / BOOT_LOAD_DURATION_MS);
      const rawPct = Math.round(organicLoadCurve(t) * 100);
      const pct = readyRef.current ? rawPct : Math.min(96, rawPct);

      setBootProgress((prev) => Math.max(prev, pct));

      if (t >= 1 && readyRef.current) {
        finishing = true;
        window.clearInterval(intervalId);
        setBootProgress(100);
        settleTimer = window.setTimeout(() => {
          if (cancelled) return;
          setBootFading(true);
          fadeTimer = window.setTimeout(() => {
            if (!cancelled) setStage("title");
          }, 420);
        }, 240);
      }
    };

    const intervalId = window.setInterval(tick, LOAD_TICK_MS);
    tick();

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      if (settleTimer !== undefined) window.clearTimeout(settleTimer);
      if (fadeTimer !== undefined) window.clearTimeout(fadeTimer);
    };
  }, [stage]);

  // Support returning to Title Screen from Settings (or disconnecting in wallet-required prod mode)
  useEffect(() => {
    if (stage === "playing" && !snap.worldEntered) {
      setStage("title");
    }
  }, [stage, snap.worldEntered]);

  useEffect(() => {
    if (stage === "playing" && ENTRY_CONFIG.requireWalletLogin && !snap.session) {
      gameRuntime.setWorldEntered(false);
    }
  }, [stage, snap.session]);

  const runTimedEnterLoad = useCallback(
    async (
      durationMs: number,
      subtitle: string,
      milestones: readonly LoadMilestone[],
      backgroundTask?: Promise<unknown>
    ) => {
      setStage("entering");
      setEnterState({
        progress: 0,
        label: milestones[0]?.label ?? "Opening Wickstead Hollow…",
        subtitle,
        fadingOut: false,
      });

      let bgDone = !backgroundTask;
      if (backgroundTask) {
        void backgroundTask.then(
          () => {
            bgDone = true;
          },
          () => {
            bgDone = true;
          }
        );
      }

      const startedAt = performance.now();
      let maxPct = 0;
      while (true) {
        const t = Math.min(1, (performance.now() - startedAt) / durationMs);
        const rawPct = Math.round(organicLoadCurve(t) * 100);
        const pct = bgDone ? rawPct : Math.min(96, rawPct);
        maxPct = Math.max(maxPct, pct);

        setEnterState({
          progress: maxPct,
          label: milestoneLabelFor(maxPct, milestones),
          subtitle,
          fadingOut: false,
        });

        if (t >= 1 && bgDone) break;
        await sleep(LOAD_TICK_MS);
      }

      if (backgroundTask) {
        try {
          await backgroundTask;
        } catch {
          // Non-fatal: continue entering world cleanly so stage never hangs on "entering".
        }
      }

      setEnterState({
        progress: 100,
        label: milestoneLabelFor(100, milestones),
        subtitle,
        fadingOut: false,
      });
      await sleep(320);

      gameRuntime.setWorldEntered(true);
      setEnterState((prev) => ({ ...prev, fadingOut: true }));
      await sleep(400);
      setStage("playing");
    },
    []
  );

  const handleEnterWallet = useCallback(
    async (session: AuthSession) => {
      if (enteringRef.current) return;
      enteringRef.current = true;
      try {
        await runTimedEnterLoad(
          ENTER_LOAD_DURATION_MS,
          session.demoMode ? "Devnet Demo Estate" : "Solana Wallet Connected",
          WALLET_ENTER_MILESTONES,
          gameRuntime.setSession(session)
        );
      } finally {
        enteringRef.current = false;
      }
    },
    [runTimedEnterLoad]
  );

  const handleEnterGuest = useCallback(async () => {
    if (enteringRef.current || ENTRY_CONFIG.requireWalletLogin) return;
    enteringRef.current = true;
    try {
      await runTimedEnterLoad(
        ENTER_LOAD_DURATION_MS,
        "Guest Trial · Local Save",
        GUEST_ENTER_MILESTONES
      );
    } finally {
      enteringRef.current = false;
    }
  }, [runTimedEnterLoad]);

  const showGameUi = stage === "playing" || (stage === "entering" && enterState.fadingOut);
  const showTitle = stage === "title" || (stage === "boot" && bootFading);

  return (
    <div className="viewport-root">
      <canvas ref={canvasRef} className={`game-canvas ${showGameUi ? "" : "is-hidden"}`} />

      {showGameUi && (
        <>
          <HudOverlay snap={snap} />
          <TouchControls snap={snap} />
          <DialogueOverlay snap={snap} />
          <SettingsModal snap={snap} />
          <BagModal snap={snap} />
          <CookingModal snap={snap} />
          <LivestockModal snap={snap} />
          <FriendsModal snap={snap} />
          <ShopModal snap={snap} />
          <CharCreatorModal snap={snap} />
          <SleepModal snap={snap} />
          <MineElevatorModal snap={snap} />
          <WorldMapModal snap={snap} />
          <CalendarModal snap={snap} />
          <MarketModal snap={snap} />
          <RentalsModal snap={snap} />
          <WalletBridgeModal snap={snap} />
        </>
      )}

      {showTitle && (
        <TitleScreen
          snap={snap}
          onEnterWallet={(s) => void handleEnterWallet(s)}
          onEnterGuest={() => void handleEnterGuest()}
        />
      )}

      {stage === "boot" && <BootSplashScreen progress={bootProgress} fadingOut={bootFading} />}

      {stage === "entering" && (
        <LoadingScreen
          progress={enterState.progress}
          label={enterState.label}
          subtitle={enterState.subtitle}
          fadingOut={enterState.fadingOut}
        />
      )}
    </div>
  );
}
