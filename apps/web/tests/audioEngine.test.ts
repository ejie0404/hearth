import test from "node:test";
import assert from "node:assert/strict";
import { AudioEngine, type FarmAnimalSoundKind, type FootstepSurface, type WildAnimalSoundKind } from "../src/engine/audioEngine.js";

class MockAudioParam {
  values: number[] = [];
  setValueAtTime(v: number) {
    assert.ok(Number.isFinite(v), "AudioParam value must be finite");
    this.values.push(v);
  }
  linearRampToValueAtTime(v: number) {
    assert.ok(Number.isFinite(v), "AudioParam linear ramp must be finite");
    this.values.push(v);
  }
  exponentialRampToValueAtTime(v: number) {
    assert.ok(Number.isFinite(v) && v > 0, `AudioParam exponential ramp must be > 0 (got ${v})`);
    this.values.push(v);
  }
}

class MockNode {
  connected = 0;
  connect() {
    this.connected += 1;
  }
}

class MockAudioContext {
  state: AudioContextState = "suspended";
  currentTime = 0;
  sampleRate = 44100;
  destination = new MockNode();
  oscillatorsCreated = 0;
  bufferSourcesCreated = 0;
  resumed = 0;
  closed = 0;
  gains: Array<MockNode & { gain: MockAudioParam }> = [];

  resume() {
    this.resumed += 1;
    this.state = "running";
    return Promise.resolve();
  }

  close() {
    this.closed += 1;
    return Promise.resolve();
  }

  createGain() {
    const node = Object.assign(new MockNode(), { gain: new MockAudioParam() });
    this.gains.push(node);
    return node;
  }

  createDynamicsCompressor() {
    return Object.assign(new MockNode(), {
      threshold: new MockAudioParam(),
      knee: new MockAudioParam(),
      ratio: new MockAudioParam(),
      attack: new MockAudioParam(),
      release: new MockAudioParam(),
    });
  }

  createBiquadFilter() {
    return Object.assign(new MockNode(), {
      type: "lowpass",
      frequency: new MockAudioParam(),
      Q: new MockAudioParam(),
    });
  }

  createOscillator() {
    this.oscillatorsCreated += 1;
    return Object.assign(new MockNode(), {
      type: "sine",
      frequency: new MockAudioParam(),
      start() {},
      stop() {},
    });
  }

  createBuffer(_channels: number, length: number, sampleRate: number) {
    const data = new Float32Array(length);
    return {
      duration: length / sampleRate,
      sampleRate,
      getChannelData: () => data,
    };
  }

  createBufferSource() {
    this.bufferSourcesCreated += 1;
    return Object.assign(new MockNode(), {
      buffer: null,
      start() {},
      stop() {},
    });
  }
}

test("AudioEngine synthesizes all animal, gathering, farming, and UI SFX cleanly without errors", () => {
  let activeCtx: MockAudioContext | null = null;
  const FakeAC = function (this: unknown) {
    activeCtx = new MockAudioContext();
    return activeCtx;
  } as unknown as typeof AudioContext;

  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = { AudioContext: FakeAC };

  try {
    const engine = new AudioEngine();
    engine.unlockFromGesture();
    assert.ok(activeCtx, "unlockFromGesture should eagerly create AudioContext");
    assert.equal(activeCtx!.resumed, 1, "unlockFromGesture should resume suspended AudioContext");

    const farmKinds: FarmAnimalSoundKind[] = ["horse", "chicken", "pig", "cow"];
    for (const kind of farmKinds) {
      const beforeOsc = activeCtx!.oscillatorsCreated;
      engine.animal(kind);
      assert.ok(activeCtx!.oscillatorsCreated > beforeOsc, `animal(${kind}) should schedule oscillators`);
    }

    const wildKinds: WildAnimalSoundKind[] = ["rabbit", "fox", "seagull", "crab"];
    for (const species of wildKinds) {
      const before = activeCtx!.oscillatorsCreated + activeCtx!.bufferSourcesCreated;
      engine.wildAnimal(species);
      assert.ok(
        activeCtx!.oscillatorsCreated + activeCtx!.bufferSourcesCreated > before,
        `wildAnimal(${species}) should schedule audio nodes`
      );
    }

    const beforeNoise = activeCtx!.bufferSourcesCreated;
    engine.hoe(false);
    engine.hoe(true);
    engine.axe();
    engine.woodBreak();
    engine.hammer();
    engine.stoneBreak();
    engine.forge();
    engine.pickup();
    engine.harvest();
    engine.water();
    engine.seed();
    engine.sickle();
    engine.eat();
    engine.coin();
    engine.heart();
    engine.door();
    engine.gate(true);
    engine.gate(false);
    engine.splash();
    engine.bite();
    engine.comboStep(2);
    engine.catchFish();
    engine.morning();
    engine.click();
    engine.talkBlip(1.1);

    const surfaces: FootstepSurface[] = ["grass", "dirt", "wood", "stone"];
    for (const surface of surfaces) {
      engine.step(surface);
    }

    assert.ok(activeCtx!.bufferSourcesCreated > beforeNoise, "tactile farm/gathering SFX should layer filtered noise");

    // Muting suppresses all subsequent sound scheduling
    engine.sfxMuted = true;
    const oscMuted = activeCtx!.oscillatorsCreated;
    const bufMuted = activeCtx!.bufferSourcesCreated;
    engine.horse();
    engine.axe();
    engine.hammer();
    engine.pickup();
    assert.equal(activeCtx!.oscillatorsCreated, oscMuted);
    assert.equal(activeCtx!.bufferSourcesCreated, bufMuted);

    // Volume clamping works cleanly
    engine.sfxMuted = false;
    engine.setSfxVolume(0.5);
    assert.equal(engine.sfxVolume, 0.5);
    engine.setSfxVolume(2);
    assert.equal(engine.sfxVolume, 1);
    engine.setSfxVolume(-1);
    assert.equal(engine.sfxVolume, 0);

    engine.destroy();
    assert.equal(activeCtx!.closed, 1);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});
