export const HOT_SPRING_TICK_SEC = 2.0;
export const HOT_SPRING_TICK_GAIN = 5;

export interface HotSpringSoakState {
  inWater: boolean;
  timerSec: number;
  notifiedFull: boolean;
}

export interface HotSpringSoakStep {
  nextState: HotSpringSoakState;
  staminaGain: number;
  justEntered: boolean;
  becameFull: boolean;
}

/**
 * Returns true when a tile in `forest` is occupied by the curved mossy boulder rim
 * or north bamboo privacy fence framing the Pinewood Mountain Hot Spring.
 * Leaves the west cedar bath stairs (`tx=29, ty=20..21`) and soaking basin (`tx=30..33, ty=19..21`) open.
 */
export function isHotSpringRimBlocked(zoneId: string, tx: number, ty: number): boolean {
  if (zoneId !== "forest") return false;
  if (ty === 18 && tx >= 29 && tx <= 34) return true;
  if (ty === 22 && tx >= 29 && tx <= 34) return true;
  if (tx === 34 && ty >= 18 && ty <= 22) return true;
  if (tx === 29 && ty === 19) return true;
  return false;
}

/** Returns true for walkable thermal water tiles inside the hot spring basin. */
export function isHotSpringWaterTile(zoneId: string, tx: number, ty: number): boolean {
  return zoneId === "forest" && tx >= 30 && tx <= 33 && ty >= 19 && ty <= 21;
}

/** Returns true when a world pixel point (base 16px coords) is standing in the hot spring water. */
export function isPointInHotSpring(zoneId: string, wx: number, wy: number): boolean {
  return (
    zoneId === "forest" &&
    wx >= 29.75 * 16 &&
    wx <= 34.0 * 16 &&
    wy >= 18.85 * 16 &&
    wy <= 22.05 * 16
  );
}

/** Advances the hot-spring soaking timer and awards periodic stamina ticks (`+5` every `2.0s`). */
export function advanceHotSpringSoak(
  state: HotSpringSoakState,
  currentlyInWater: boolean,
  dt: number,
  stamina: number,
  maxStamina: number
): HotSpringSoakStep {
  if (!currentlyInWater) {
    return {
      nextState: { inWater: false, timerSec: 0, notifiedFull: false },
      staminaGain: 0,
      justEntered: false,
      becameFull: false,
    };
  }

  const justEntered = !state.inWater;
  if (stamina >= maxStamina) {
    return {
      nextState: { inWater: true, timerSec: 0, notifiedFull: true },
      staminaGain: 0,
      justEntered,
      becameFull: false,
    };
  }

  let timerSec = (justEntered ? 0 : state.timerSec) + Math.max(0, dt);
  let gain = 0;
  while (timerSec >= HOT_SPRING_TICK_SEC) {
    timerSec -= HOT_SPRING_TICK_SEC;
    gain += HOT_SPRING_TICK_GAIN;
  }

  const clampedGain = Math.max(0, Math.min(gain, maxStamina - stamina));
  const becameFull = clampedGain > 0 && stamina + clampedGain >= maxStamina && !state.notifiedFull;
  const isNowFull = stamina + clampedGain >= maxStamina;

  return {
    nextState: {
      inWater: true,
      timerSec: isNowFull ? 0 : timerSec,
      notifiedFull: isNowFull ? true : state.notifiedFull,
    },
    staminaGain: clampedGain,
    justEntered,
    becameFull,
  };
}
