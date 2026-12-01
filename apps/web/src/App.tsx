import { useEffect, useRef, useSyncExternalStore } from "react";
import { gameRuntime } from "./engine/gameRuntime.js";
import { DialogueOverlay } from "./ui/DialogueOverlay.js";
import { HudOverlay } from "./ui/HudOverlay.js";
import { TouchControls } from "./ui/TouchControls.js";
import {
  BagModal,
  CharCreatorModal,
  FriendsModal,
  MineElevatorModal,
  SettingsModal,
  SleepModal,
} from "./ui/modals/CoreModals.js";
import { ShopModal } from "./ui/modals/ShopModal.js";
import { MarketModal, RentalsModal, WalletBridgeModal } from "./ui/modals/Web3Modals.js";

const subscribe = (cb: () => void) => gameRuntime.subscribe(cb);
const getSnapshot = () => gameRuntime.getSnapshot();

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snap = useSyncExternalStore(subscribe, getSnapshot);

  useEffect(() => {
    void gameRuntime.init();
    return () => gameRuntime.destroy();
  }, []);

  useEffect(() => {
    gameRuntime.attachCanvas(canvasRef.current);
  }, []);

  return (
    <div className="viewport-root">
      <canvas ref={canvasRef} className="game-canvas" />
      <HudOverlay snap={snap} />
      <TouchControls snap={snap} />
      <DialogueOverlay snap={snap} />
      <SettingsModal snap={snap} />
      <BagModal snap={snap} />
      <FriendsModal snap={snap} />
      <ShopModal snap={snap} />
      <CharCreatorModal snap={snap} />
      <SleepModal snap={snap} />
      <MineElevatorModal snap={snap} />
      <MarketModal snap={snap} />
      <RentalsModal snap={snap} />
      <WalletBridgeModal snap={snap} />
    </div>
  );
}
