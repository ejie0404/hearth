// Fishing combo: a timing minigame after a fish is hooked. Each step, a marker sweeps once across a bar; press
// the action key while it's inside the lit zone to land that step, then the next step sweeps faster with a
// narrower zone. Miss, or let the marker run past the zone, and the fish gets away. Rarer fish need more steps,
// start faster and give smaller zones: the press window runs from ~310ms (first Creek Fish step) down to
// ~82ms (last Golden Carp step).
// The fish is rolled when it's hooked (the server does this online), so difficulty can depend on it. The server
// can't see key presses, so it only checks the landing came no sooner than a perfect player could manage.

export interface ComboRules {
  steps: number;
  sweepMs: number; // first sweep across the bar
  zone: number; // first zone width, as a fraction of the bar
}

export const FISH_COMBO: Record<string, ComboRules> = {
  "fish-small": { steps: 3, sweepMs: 1300, zone: 0.24 },
  "fish-trout": { steps: 4, sweepMs: 1150, zone: 0.18 },
  "fish-bream": { steps: 5, sweepMs: 1000, zone: 0.14 },
  "fish-gold": { steps: 6, sweepMs: 960, zone: 0.132 },
};

export const COMBO_SPEEDUP = 0.95; // each step sweeps 5% faster...
export const COMBO_SHRINK = 0.965; // ...with a 3.5% narrower zone
export const COMBO_LEAD_IN_MS = 700; // after hooking, before the first sweep
export const COMBO_STEP_GAP_MS = 250; // "Hit!" pause between steps
const ZONE_EARLIEST = 0.35; // zones never start before this, so there's always time to react

export interface ComboStep {
  sweepMs: number;
  zoneStart: number;
  zoneWidth: number;
}

export function comboSteps(fishId: string, rand: () => number): ComboStep[] {
  const r = FISH_COMBO[fishId] ?? FISH_COMBO["fish-small"];
  return Array.from({ length: r.steps }, (_, i) => {
    const zoneWidth = r.zone * COMBO_SHRINK ** i;
    return {
      sweepMs: Math.round(r.sweepMs * COMBO_SPEEDUP ** i),
      zoneWidth,
      zoneStart: ZONE_EARLIEST + rand() * (0.95 - ZONE_EARLIEST - zoneWidth),
    };
  });
}

/** Server-side bounds on hook → landing for this fish: minMs is under what a perfect player can do, maxMs over the slowest win. */
export function comboTiming(fishId: string): { minMs: number; maxMs: number } {
  const r = FISH_COMBO[fishId] ?? FISH_COMBO["fish-small"];
  let fastest = COMBO_LEAD_IN_MS + (r.steps - 1) * COMBO_STEP_GAP_MS;
  let slowest = fastest;
  for (let i = 0; i < r.steps; i++) {
    const sweep = r.sweepMs * COMBO_SPEEDUP ** i;
    fastest += ZONE_EARLIEST * sweep;
    slowest += sweep;
  }
  return { minMs: Math.floor(fastest * 0.8), maxMs: Math.ceil(slowest) }; // 0.8: room for network jitter
}

/** Where the marker is (0..1) `ms` into a step's sweep, and whether a press then lands it. */
export function comboPress(step: ComboStep, ms: number): boolean {
  const at = ms / step.sweepMs;
  return at >= step.zoneStart && at <= step.zoneStart + step.zoneWidth;
}
