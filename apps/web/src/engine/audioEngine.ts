// Layered WebAudio SFX & streaming HTMLAudio BGM engine with formant animal calls,
// tactile noise-layered gathering/farming SFX, smooth fades, and track-slot support.

export type BgmTrackKey =
  | "main"
  | "town"
  | "forest"
  | "mine"
  | "harbor"
  | "night"
  | "interior"
  | "summer"
  | "autumn"
  | "winter"
  | "rain"
  | "festival"
  | "romance";

export type FarmAnimalSoundKind = "cow" | "chicken" | "pig" | "horse";
export type WildAnimalSoundKind = "rabbit" | "fox" | "seagull" | "crab";
export type FootstepSurface = "grass" | "dirt" | "wood" | "stone";

/**
 * Drop additional .mp3/.ogg files into apps/web/public/audio/ and map them here.
 * Any unmapped key gracefully falls back to `main` (hearth-track.mp3) without restarting playback.
 */
export const BGM_TRACKS: Partial<Record<BgmTrackKey, string>> & { main: string } = {
  main: "/audio/hearth-track.mp3",
};

interface ToneOptions {
  attack?: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
  filterFreqTo?: number;
  filterQ?: number;
  vibratoHz?: number;
  vibratoDepth?: number;
}

interface NoiseOptions {
  vol?: number;
  delay?: number;
  attack?: number;
  filterType?: BiquadFilterType;
  freq?: number;
  freqTo?: number;
  q?: number;
}

function clampFreq(hz: number): number {
  return Math.max(25, Math.min(18000, hz));
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private fadingOutAudio: HTMLAudioElement | null = null;
  private currentTrackUrl: string | null = null;
  private loadedTrackUrl: string | null = null;
  private fadeTimer: number | null = null;
  private pendingUnlock = false;
  sfxMuted = false;
  sfxVolume = 0.85;
  musicMuted = false;
  musicVolume = 0.45;

  private ensureCtx(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.sfxBus = null;
      this.noiseBuffer = null;
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureSfxBus(ac: AudioContext): AudioNode {
    if (this.sfxBus) {
      this.sfxBus.gain.setValueAtTime(this.sfxMuted ? 0 : this.sfxVolume, ac.currentTime);
      return this.sfxBus;
    }
    const master = ac.createGain();
    master.gain.setValueAtTime(this.sfxMuted ? 0 : this.sfxVolume, ac.currentTime);
    try {
      const comp = ac.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-10, ac.currentTime);
      comp.knee.setValueAtTime(12, ac.currentTime);
      comp.ratio.setValueAtTime(4, ac.currentTime);
      comp.attack.setValueAtTime(0.003, ac.currentTime);
      comp.release.setValueAtTime(0.12, ac.currentTime);
      master.connect(comp);
      comp.connect(ac.destination);
    } catch {
      master.connect(ac.destination);
    }
    this.sfxBus = master;
    return master;
  }

  private ensureNoiseBuffer(ac: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ac.sampleRate) {
      return this.noiseBuffer;
    }
    try {
      const length = Math.max(1, Math.floor(ac.sampleRate * 1.5));
      const buf = ac.createBuffer(1, length, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
      return buf;
    } catch {
      return null;
    }
  }

  private jitter(base: number, spread = 0.06): number {
    return base * (1 + (Math.random() * 2 - 1) * spread);
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol = 0.16,
    delay = 0,
    slideTo?: number,
    opts?: ToneOptions
  ): void {
    if (this.sfxMuted || this.sfxVolume <= 0.001) return;
    const ac = this.ensureCtx();
    if (!ac) return;
    try {
      const bus = this.ensureSfxBus(ac);
      const t0 = ac.currentTime + Math.max(0, delay);
      const safeDur = Math.max(0.015, dur);
      const attack = Math.min(safeDur * 0.45, Math.max(0.003, opts?.attack ?? 0.006));
      const osc = ac.createOscillator();
      const gain = ac.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(clampFreq(freq), t0);
      if (slideTo !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(clampFreq(slideTo), t0 + safeDur);
      }

      if (opts?.vibratoHz && opts.vibratoDepth) {
        const lfo = ac.createOscillator();
        const lfoGain = ac.createGain();
        lfo.type = "sine";
        lfo.frequency.setValueAtTime(opts.vibratoHz, t0);
        lfoGain.gain.setValueAtTime(opts.vibratoDepth, t0);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(t0);
        lfo.stop(t0 + safeDur + 0.02);
      }

      const peak = Math.max(0.001, vol);
      gain.gain.setValueAtTime(0.0005, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + safeDur);

      if (opts?.filterFreq) {
        const filter = ac.createBiquadFilter();
        filter.type = opts.filterType ?? "bandpass";
        filter.frequency.setValueAtTime(clampFreq(opts.filterFreq), t0);
        if (opts.filterFreqTo !== undefined) {
          filter.frequency.exponentialRampToValueAtTime(clampFreq(opts.filterFreqTo), t0 + safeDur);
        }
        filter.Q.setValueAtTime(opts.filterQ ?? 2.0, t0);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(bus);
      osc.start(t0);
      osc.stop(t0 + safeDur + 0.02);
    } catch {}
  }

  private noise(dur: number, opts: NoiseOptions = {}): void {
    if (this.sfxMuted || this.sfxVolume <= 0.001) return;
    const ac = this.ensureCtx();
    if (!ac) return;
    const buf = this.ensureNoiseBuffer(ac);
    if (!buf) return;
    try {
      const bus = this.ensureSfxBus(ac);
      const t0 = ac.currentTime + Math.max(0, opts.delay ?? 0);
      const safeDur = Math.max(0.015, dur);
      const attack = Math.min(safeDur * 0.4, Math.max(0.002, opts.attack ?? 0.004));
      const src = ac.createBufferSource();
      src.buffer = buf;

      const filter = ac.createBiquadFilter();
      filter.type = opts.filterType ?? "bandpass";
      filter.frequency.setValueAtTime(clampFreq(opts.freq ?? 1200), t0);
      if (opts.freqTo !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(clampFreq(opts.freqTo), t0 + safeDur);
      }
      filter.Q.setValueAtTime(opts.q ?? 1.2, t0);

      const gain = ac.createGain();
      const peak = Math.max(0.001, opts.vol ?? 0.16);
      gain.gain.setValueAtTime(0.0005, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + safeDur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(bus);

      const maxOffset = Math.max(0, buf.duration - safeDur - 0.02);
      const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
      src.start(t0, offset, safeDur + 0.015);
      src.stop(t0 + safeDur + 0.02);
    } catch {}
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.85));
    if (this.ctx && this.sfxBus) {
      try {
        this.sfxBus.gain.setValueAtTime(this.sfxMuted ? 0 : this.sfxVolume, this.ctx.currentTime);
      } catch {}
    }
  }

  // --- UI & Dialogue ---

  click(): void {
    this.tone(this.jitter(620, 0.03), 0.04, "triangle", 0.14, 0, 480);
  }

  talkBlip(pitch = 1): void {
    this.tone(this.jitter(380 * pitch, 0.04), 0.032, "triangle", 0.09);
  }

  // --- Farm Animal Sounds ---

  cow(): void {
    if (this.sfxMuted || this.sfxVolume <= 0.001) return;
    const ac = this.ensureCtx();
    if (!ac) return;
    try {
      const bus = this.ensureSfxBus(ac);
      const t0 = ac.currentTime;
      const dur = 0.62;
      const base = this.jitter(128, 0.06);

      const osc = ac.createOscillator();
      const sub = ac.createOscillator();
      osc.type = "sawtooth";
      sub.type = "sine";

      osc.frequency.setValueAtTime(base, t0);
      osc.frequency.exponentialRampToValueAtTime(base * 1.24, t0 + 0.16);
      osc.frequency.exponentialRampToValueAtTime(base * 1.12, t0 + 0.38);
      osc.frequency.exponentialRampToValueAtTime(base * 0.86, t0 + dur);

      sub.frequency.setValueAtTime(base, t0);
      sub.frequency.exponentialRampToValueAtTime(base * 1.24, t0 + 0.16);
      sub.frequency.exponentialRampToValueAtTime(base * 0.86, t0 + dur);

      const lfo = ac.createOscillator();
      const lfoGain = ac.createGain();
      lfo.frequency.setValueAtTime(5.2, t0);
      lfoGain.gain.setValueAtTime(3.2, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      // Dual vocal formant filters ("M-oo-oo")
      const f1 = ac.createBiquadFilter();
      f1.type = "bandpass";
      f1.frequency.setValueAtTime(310, t0);
      f1.frequency.exponentialRampToValueAtTime(420, t0 + 0.18);
      f1.frequency.exponentialRampToValueAtTime(290, t0 + dur);
      f1.Q.setValueAtTime(2.6, t0);

      const f2 = ac.createBiquadFilter();
      f2.type = "bandpass";
      f2.frequency.setValueAtTime(760, t0);
      f2.frequency.exponentialRampToValueAtTime(620, t0 + dur);
      f2.Q.setValueAtTime(3.2, t0);

      const g1 = ac.createGain();
      const g2 = ac.createGain();
      const subGain = ac.createGain();
      const env = ac.createGain();
      g1.gain.setValueAtTime(0.9, t0);
      g2.gain.setValueAtTime(0.45, t0);
      subGain.gain.setValueAtTime(0.32, t0);

      env.gain.setValueAtTime(0.0005, t0);
      env.gain.linearRampToValueAtTime(0.34, t0 + 0.065);
      env.gain.linearRampToValueAtTime(0.32, t0 + 0.36);
      env.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

      osc.connect(f1);
      osc.connect(f2);
      f1.connect(g1);
      f2.connect(g2);
      g1.connect(env);
      g2.connect(env);
      sub.connect(subGain);
      subGain.connect(env);
      env.connect(bus);

      osc.start(t0);
      sub.start(t0);
      lfo.start(t0);
      osc.stop(t0 + dur + 0.03);
      sub.stop(t0 + dur + 0.03);
      lfo.stop(t0 + dur + 0.03);
    } catch {}
  }

  chicken(): void {
    // 2-3 bright staccato nasal clucks ("bawk-bawk!")
    const clucks = Math.random() < 0.45 ? 3 : 2;
    const base = this.jitter(500, 0.07);
    for (let i = 0; i < clucks; i++) {
      const d = i * 0.105;
      const pitchMult = i === 1 ? 1.12 : i === 2 ? 0.96 : 1.0;
      const f0 = base * pitchMult;
      // Crisp beak attack click
      this.noise(0.022, { delay: d, vol: 0.14, filterType: "bandpass", freq: 2400, q: 2.2 });
      // Rapid upward chirp then downward drop
      this.tone(f0, 0.034, "sawtooth", 0.24, d, f0 * 1.72, {
        attack: 0.004,
        filterType: "bandpass",
        filterFreq: 1250 * pitchMult,
        filterQ: 3.0,
      });
      this.tone(f0 * 1.65, 0.055, "triangle", 0.22, d + 0.028, f0 * 0.72, {
        attack: 0.004,
        filterType: "bandpass",
        filterFreq: 1050 * pitchMult,
        filterQ: 2.6,
      });
    }
  }

  pig(): void {
    // Playful double guttural "oink-oink!" with nasal snort
    const base = this.jitter(142, 0.07);
    const oinks = [
      { delay: 0, dur: 0.11, mult: 1.0, peak: 1.72 },
      { delay: 0.145, dur: 0.13, mult: 1.12, peak: 1.85 },
    ];
    for (const o of oinks) {
      const fStart = base * o.mult;
      // Breathy nasal snort onset
      this.noise(o.dur * 0.72, {
        delay: o.delay,
        vol: 0.19,
        attack: 0.008,
        filterType: "bandpass",
        freq: 820 * o.mult,
        freqTo: 1250 * o.mult,
        q: 2.4,
      });
      // Rising grunt scoop
      this.tone(fStart, o.dur * 0.58, "sawtooth", 0.28, o.delay, fStart * o.peak, {
        attack: 0.01,
        filterType: "bandpass",
        filterFreq: 520 * o.mult,
        filterFreqTo: 780 * o.mult,
        filterQ: 2.8,
      });
      // Falling oink tail
      this.tone(fStart * o.peak, o.dur * 0.52, "triangle", 0.22, o.delay + o.dur * 0.48, fStart * 0.85, {
        attack: 0.005,
        filterType: "lowpass",
        filterFreq: 680 * o.mult,
        filterQ: 1.8,
      });
    }
  }

  horse(): void {
    if (this.sfxMuted || this.sfxVolume <= 0.001) return;
    const ac = this.ensureCtx();
    if (!ac) return;
    try {
      const bus = this.ensureSfxBus(ac);
      const t0 = ac.currentTime;
      const dur = 0.54;
      const base = this.jitter(520, 0.06);

      // Brief breathy snort before the whinny
      this.noise(0.06, { delay: 0, vol: 0.14, filterType: "bandpass", freq: 1100, freqTo: 1800, q: 1.8 });

      const osc = ac.createOscillator();
      const harm = ac.createOscillator();
      osc.type = "sawtooth";
      harm.type = "triangle";

      // Classic horse neigh contour: quick swoop up to high peak, warbling descent
      osc.frequency.setValueAtTime(base * 0.88, t0 + 0.02);
      osc.frequency.exponentialRampToValueAtTime(base * 1.62, t0 + 0.11);
      osc.frequency.exponentialRampToValueAtTime(base * 1.24, t0 + 0.28);
      osc.frequency.exponentialRampToValueAtTime(base * 0.66, t0 + dur);

      harm.frequency.setValueAtTime(base * 1.76, t0 + 0.02);
      harm.frequency.exponentialRampToValueAtTime(base * 3.1, t0 + 0.11);
      harm.frequency.exponentialRampToValueAtTime(base * 1.32, t0 + dur);

      // Expressive whinny vibrato
      const lfo = ac.createOscillator();
      const lfoGain = ac.createGain();
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(14.5, t0);
      lfoGain.gain.setValueAtTime(42, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const formant = ac.createBiquadFilter();
      formant.type = "bandpass";
      formant.frequency.setValueAtTime(1350, t0 + 0.02);
      formant.frequency.exponentialRampToValueAtTime(920, t0 + dur);
      formant.Q.setValueAtTime(2.2, t0);

      const env = ac.createGain();
      env.gain.setValueAtTime(0.0005, t0 + 0.02);
      env.gain.linearRampToValueAtTime(0.32, t0 + 0.085);
      env.gain.linearRampToValueAtTime(0.28, t0 + 0.26);
      env.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

      const harmGain = ac.createGain();
      harmGain.gain.setValueAtTime(0.22, t0);

      osc.connect(formant);
      harm.connect(harmGain);
      harmGain.connect(formant);
      formant.connect(env);
      env.connect(bus);

      osc.start(t0 + 0.02);
      harm.start(t0 + 0.02);
      lfo.start(t0 + 0.02);
      osc.stop(t0 + dur + 0.03);
      harm.stop(t0 + dur + 0.03);
      lfo.stop(t0 + dur + 0.03);
    } catch {}
  }

  animal(kind: FarmAnimalSoundKind): void {
    switch (kind) {
      case "cow":
        this.cow();
        break;
      case "chicken":
        this.chicken();
        break;
      case "pig":
        this.pig();
        break;
      case "horse":
        this.horse();
        break;
    }
  }

  wildAnimal(species: WildAnimalSoundKind): void {
    if (species === "seagull") {
      const f = this.jitter(1480, 0.07);
      this.tone(f, 0.12, "triangle", 0.14, 0, f * 1.15, {
        attack: 0.012,
        vibratoHz: 18,
        vibratoDepth: 25,
      });
      this.tone(f * 1.12, 0.22, "sawtooth", 0.12, 0.1, f * 0.64, {
        attack: 0.01,
        filterType: "bandpass",
        filterFreq: 1600,
        filterQ: 2.5,
      });
    } else if (species === "fox") {
      const f = this.jitter(680, 0.07);
      this.tone(f, 0.06, "triangle", 0.16, 0, f * 1.42, { attack: 0.005 });
      this.tone(f * 1.38, 0.08, "sawtooth", 0.12, 0.055, f * 0.82, {
        filterType: "bandpass",
        filterFreq: 1300,
        filterQ: 2.2,
      });
    } else if (species === "crab") {
      this.noise(0.02, { vol: 0.14, filterType: "bandpass", freq: 3400, q: 4.0 });
      this.noise(0.02, { delay: 0.055, vol: 0.14, filterType: "bandpass", freq: 3800, q: 4.0 });
    } else {
      // Rabbit soft hop rustle
      this.noise(0.06, { vol: 0.11, filterType: "bandpass", freq: 1800, freqTo: 900, q: 1.2 });
      this.tone(this.jitter(220, 0.08), 0.045, "sine", 0.1, 0.01, 130);
    }
  }

  // --- Farming, Gathering & Tool SFX ---

  hoe(completed = false): void {
    // Earthy dirt dig: gritty soil scrape + spade thud
    const f = this.jitter(165, 0.07);
    this.noise(0.095, {
      vol: 0.28,
      attack: 0.004,
      filterType: "bandpass",
      freq: 780,
      freqTo: 1550,
      q: 1.1,
    });
    this.tone(f, 0.09, "triangle", 0.26, 0, f * 0.42);
    this.tone(f * 0.65, 0.07, "sine", 0.22, 0.012, 48);
    if (completed) {
      // Extra satisfying clod flip when soil is fully tilled
      this.noise(0.085, {
        delay: 0.055,
        vol: 0.22,
        filterType: "lowpass",
        freq: 1100,
        freqTo: 420,
        q: 0.9,
      });
      this.tone(this.jitter(260, 0.05), 0.065, "triangle", 0.14, 0.06, 175);
    }
  }

  water(): void {
    // Bubbling water pour + gentle droplet ripples
    this.noise(0.22, {
      vol: 0.22,
      attack: 0.015,
      filterType: "bandpass",
      freq: 850,
      freqTo: 1950,
      q: 1.6,
    });
    const base = this.jitter(440, 0.06);
    this.tone(base, 0.075, "sine", 0.14, 0.01, base * 1.55);
    this.tone(base * 1.25, 0.075, "sine", 0.13, 0.065, base * 1.88);
    this.tone(base * 1.48, 0.085, "sine", 0.11, 0.125, base * 2.1);
  }

  seed(): void {
    // Delicate seed scatter rattle + soft planting pat
    for (let i = 0; i < 3; i++) {
      this.noise(0.028, {
        delay: i * 0.038,
        vol: 0.14,
        filterType: "highpass",
        freq: 2600 + i * 350,
        q: 1.5,
      });
      this.tone(this.jitter(660 + i * 110, 0.05), 0.036, "triangle", 0.12, i * 0.038, 760 + i * 120);
    }
  }

  sickle(): void {
    // Crisp swish & grassy slice
    this.noise(0.11, {
      vol: 0.24,
      attack: 0.005,
      filterType: "bandpass",
      freq: 1200,
      freqTo: 3200,
      q: 1.5,
    });
    this.tone(this.jitter(520, 0.06), 0.07, "sawtooth", 0.12, 0.01, 210, {
      filterType: "bandpass",
      filterFreq: 1600,
      filterQ: 1.8,
    });
  }

  axe(): void {
    // Woody THWACK! Sharp impact crack + hollow timber resonance + low punch
    const base = this.jitter(310, 0.07);
    this.noise(0.045, {
      vol: 0.3,
      attack: 0.002,
      filterType: "bandpass",
      freq: 1650,
      freqTo: 720,
      q: 1.4,
    });
    this.tone(base, 0.08, "triangle", 0.28, 0, base * 0.48);
    this.tone(base * 2.15, 0.055, "square", 0.14, 0.003, base * 1.05, {
      filterType: "bandpass",
      filterFreq: 980,
      filterQ: 2.0,
    });
    this.tone(115, 0.075, "sine", 0.24, 0.005, 52);
  }

  woodBreak(): void {
    // Timber splinter crack + tumbling log thuds
    this.noise(0.13, {
      delay: 0.03,
      vol: 0.26,
      attack: 0.004,
      filterType: "bandpass",
      freq: 1900,
      freqTo: 520,
      q: 1.3,
    });
    this.tone(this.jitter(230, 0.06), 0.09, "triangle", 0.24, 0.05, 110);
    this.tone(this.jitter(170, 0.06), 0.1, "triangle", 0.22, 0.13, 82);
  }

  hammer(): void {
    // Metallic stone hammer TINK-CRACK!
    const ring = this.jitter(1420, 0.06);
    // Gritty rock impact burst
    this.noise(0.055, {
      vol: 0.28,
      attack: 0.002,
      filterType: "bandpass",
      freq: 2400,
      freqTo: 1100,
      q: 1.5,
    });
    // Heavy stone thump
    this.tone(this.jitter(225, 0.06), 0.085, "triangle", 0.28, 0, 82);
    // Bright metallic pick/hammer ring overtones
    this.tone(ring, 0.11, "triangle", 0.2, 0.003, ring * 0.94);
    this.tone(ring * 1.54, 0.085, "sine", 0.14, 0.003, ring * 1.48);
    this.tone(ring * 0.63, 0.07, "square", 0.09, 0.004, ring * 0.56, {
      filterType: "bandpass",
      filterFreq: 1600,
      filterQ: 2.2,
    });
  }

  stoneBreak(): void {
    // Crumbling rock shatter + rattling pebble clinks
    this.noise(0.16, {
      delay: 0.02,
      vol: 0.28,
      attack: 0.003,
      filterType: "bandpass",
      freq: 1500,
      freqTo: 420,
      q: 1.0,
    });
    this.tone(this.jitter(190, 0.06), 0.1, "triangle", 0.22, 0.03, 74);
    this.tone(this.jitter(820, 0.08), 0.045, "triangle", 0.12, 0.08, 620);
    this.tone(this.jitter(640, 0.08), 0.05, "triangle", 0.11, 0.13, 470);
  }

  forge(): void {
    // Blacksmith anvil CLANG + quench hiss
    this.hammer();
    const anvil = this.jitter(1180, 0.04);
    this.tone(anvil, 0.26, "triangle", 0.22, 0.01, anvil * 0.97);
    this.tone(anvil * 1.88, 0.2, "sine", 0.14, 0.01, anvil * 1.84);
    this.noise(0.18, {
      delay: 0.08,
      vol: 0.14,
      attack: 0.015,
      filterType: "highpass",
      freq: 3200,
      q: 0.9,
    });
  }

  pickup(): void {
    // Crisp, cheerful pop-chime
    this.tone(this.jitter(320, 0.04), 0.035, "sine", 0.16, 0, 620);
    this.tone(587.3, 0.065, "triangle", 0.2, 0.012);
    this.tone(880, 0.11, "triangle", 0.22, 0.062);
    this.tone(1760, 0.09, "sine", 0.09, 0.068);
  }

  harvest(): void {
    // Leafy pluck rustle + bright harvest chime
    this.noise(0.055, {
      vol: 0.18,
      attack: 0.003,
      filterType: "bandpass",
      freq: 2200,
      freqTo: 1200,
      q: 1.3,
    });
    this.tone(523.25, 0.06, "triangle", 0.18, 0.02);
    this.tone(698.46, 0.065, "triangle", 0.2, 0.068);
    this.tone(1046.5, 0.11, "triangle", 0.2, 0.115);
  }

  eat(): void {
    // Cozy food crunch-munch + warm restorative sparkle
    for (let i = 0; i < 2; i++) {
      this.noise(0.065, {
        delay: i * 0.105,
        vol: 0.22,
        attack: 0.004,
        filterType: "bandpass",
        freq: 1450 + i * 220,
        freqTo: 720,
        q: 1.4,
      });
      this.tone(this.jitter(220, 0.08), 0.045, "triangle", 0.12, i * 0.105, 130);
    }
    this.tone(523.25, 0.07, "sine", 0.14, 0.22);
    this.tone(659.25, 0.11, "sine", 0.16, 0.28);
  }

  coin(): void {
    // Bright metallic coin clink-clink
    this.tone(1318.5, 0.065, "triangle", 0.19, 0);
    this.tone(1760, 0.14, "triangle", 0.21, 0.055);
    this.tone(2637, 0.11, "sine", 0.08, 0.06);
  }

  heart(): void {
    // Warm cozy harp arpeggio
    this.tone(523.25, 0.08, "sine", 0.17, 0);
    this.tone(659.25, 0.08, "sine", 0.17, 0.06);
    this.tone(783.99, 0.11, "sine", 0.18, 0.12);
    this.tone(1046.5, 0.16, "triangle", 0.12, 0.175);
  }

  door(): void {
    // Wooden door latch click + gentle creak
    this.noise(0.03, { vol: 0.16, filterType: "bandpass", freq: 1400, q: 2.0 });
    this.tone(235, 0.075, "triangle", 0.18, 0, 175);
    this.tone(350, 0.075, "triangle", 0.15, 0.065, 420);
  }

  gate(opening = true): void {
    // Wooden ranch gate latch + creak
    this.noise(0.032, { vol: 0.18, filterType: "bandpass", freq: 1700, q: 2.2 });
    if (opening) {
      this.tone(210, 0.09, "sawtooth", 0.13, 0.015, 310, {
        filterType: "bandpass",
        filterFreq: 680,
        filterQ: 2.4,
      });
      this.tone(320, 0.06, "triangle", 0.15, 0.08, 390);
    } else {
      this.tone(300, 0.08, "sawtooth", 0.13, 0.01, 190, {
        filterType: "bandpass",
        filterFreq: 620,
        filterQ: 2.4,
      });
      this.tone(180, 0.065, "triangle", 0.2, 0.075, 110);
    }
  }

  step(surface: FootstepSurface = "grass"): void {
    // Very subtle tactile footstep so walking feels alive without ever overpowering
    if (surface === "wood") {
      this.tone(this.jitter(140, 0.1), 0.035, "triangle", 0.065, 0, 95);
      this.noise(0.025, { vol: 0.045, filterType: "bandpass", freq: 650, q: 1.5 });
    } else if (surface === "stone") {
      this.noise(0.024, { vol: 0.055, filterType: "bandpass", freq: 1900, freqTo: 1200, q: 2.0 });
      this.tone(this.jitter(290, 0.1), 0.025, "triangle", 0.05, 0, 170);
    } else if (surface === "dirt") {
      this.noise(0.035, { vol: 0.06, filterType: "bandpass", freq: 920, freqTo: 580, q: 1.1 });
      this.tone(this.jitter(115, 0.1), 0.03, "sine", 0.05, 0, 72);
    } else {
      this.noise(0.036, { vol: 0.05, filterType: "bandpass", freq: 1400, freqTo: 850, q: 1.0 });
    }
  }

  // --- Fishing & Time SFX ---

  splash(): void {
    // Bobber plop + splash
    this.tone(this.jitter(360, 0.05), 0.09, "sine", 0.2, 0, 170);
    this.noise(0.14, {
      delay: 0.015,
      vol: 0.22,
      filterType: "bandpass",
      freq: 1100,
      freqTo: 2200,
      q: 1.3,
    });
    this.tone(540, 0.08, "sine", 0.13, 0.045, 310);
  }

  bite(): void {
    // Urgent splash + alert chime
    this.noise(0.08, { vol: 0.2, filterType: "bandpass", freq: 1500, freqTo: 2400, q: 1.4 });
    this.tone(988, 0.075, "square", 0.16, 0, undefined, { filterType: "lowpass", filterFreq: 2600 });
    this.tone(1318, 0.095, "square", 0.16, 0.065, undefined, { filterType: "lowpass", filterFreq: 3000 });
  }

  comboStep(stepIdx: number): void {
    this.tone(520 + stepIdx * 105, 0.07, "triangle", 0.19);
  }

  catchFish(): void {
    this.noise(0.12, { vol: 0.18, filterType: "bandpass", freq: 1400, freqTo: 2400, q: 1.2 });
    this.tone(523.25, 0.075, "triangle", 0.19, 0);
    this.tone(659.25, 0.075, "triangle", 0.19, 0.065);
    this.tone(783.99, 0.075, "triangle", 0.2, 0.13);
    this.tone(1046.5, 0.18, "triangle", 0.22, 0.195);
  }

  morning(): void {
    this.tone(440, 0.1, "sine", 0.17, 0);
    this.tone(554.37, 0.1, "sine", 0.17, 0.09);
    this.tone(659.25, 0.18, "sine", 0.19, 0.18);
    this.tone(880, 0.22, "triangle", 0.14, 0.26);
  }

  // --- Background Music (HTMLAudio) ---

  private clearFade(): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private fadeVolume(audio: HTMLAudioElement, targetVol: number, durationMs = 450, onDone?: () => void): void {
    this.clearFade();
    const clampedTarget = Math.max(0, Math.min(1, targetVol));
    const startVol = audio.volume;
    const steps = Math.max(1, Math.round(durationMs / 30));
    let step = 0;
    this.fadeTimer = window.setInterval(() => {
      step += 1;
      const t = Math.min(1, step / steps);
      try {
        audio.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * t));
      } catch {}
      if (t >= 1) {
        this.clearFade();
        onDone?.();
      }
    }, 30);
  }

  private stopFadingOutAudio(): void {
    if (this.fadingOutAudio) {
      this.clearFade();
      try {
        this.fadingOutAudio.pause();
      } catch {}
      this.fadingOutAudio = null;
    }
  }

  private ensureBgm(url: string): HTMLAudioElement | null {
    if (typeof window === "undefined" || typeof Audio === "undefined") return null;
    if (this.bgmAudio && this.loadedTrackUrl === url) {
      return this.bgmAudio;
    }
    if (this.bgmAudio) {
      this.clearFade();
      try {
        this.bgmAudio.pause();
      } catch {}
    }
    const audio = new Audio(url);
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 0;
    this.bgmAudio = audio;
    this.loadedTrackUrl = url;
    this.currentTrackUrl = url;
    return audio;
  }

  private tryStartPlayback(): void {
    if (this.musicMuted) return;
    this.stopFadingOutAudio();
    const url = this.currentTrackUrl || BGM_TRACKS.main;
    const audio = this.ensureBgm(url);
    if (!audio) return;
    if (!audio.paused) {
      this.pendingUnlock = false;
      this.fadeVolume(audio, this.musicVolume, 350);
      return;
    }
    try {
      audio.volume = 0;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            this.pendingUnlock = false;
            if (!this.musicMuted && this.bgmAudio === audio) {
              this.fadeVolume(audio, this.musicVolume, 550);
            } else {
              audio.pause();
            }
          })
          .catch((err: unknown) => {
            // Only retry on gesture when browser autoplay policy blocked playback.
            const name = (err as { name?: string } | null)?.name;
            this.pendingUnlock = name === "NotAllowedError";
          });
      } else {
        this.pendingUnlock = false;
        this.fadeVolume(audio, this.musicVolume, 550);
      }
    } catch (err: unknown) {
      const name = (err as { name?: string } | null)?.name;
      this.pendingUnlock = name === "NotAllowedError";
    }
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicMuted = !enabled;
    if (enabled) {
      this.tryStartPlayback();
    } else {
      this.pendingUnlock = false;
      this.stopFadingOutAudio();
      const audio = this.bgmAudio;
      if (audio && !audio.paused) {
        this.fadeVolume(audio, 0, 260, () => {
          if (this.musicMuted) {
            try {
              audio.pause();
            } catch {}
          }
        });
      }
    }
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.45));
    if (this.bgmAudio && !this.musicMuted && !this.bgmAudio.paused) {
      this.clearFade();
      try {
        this.bgmAudio.volume = this.musicVolume;
      } catch {}
    }
  }

  setTrack(key: BgmTrackKey): void {
    const nextUrl = BGM_TRACKS[key] || BGM_TRACKS.main;
    const wasFadingOut = this.fadingOutAudio !== null;
    this.stopFadingOutAudio();

    if (this.currentTrackUrl === nextUrl && !wasFadingOut) return;
    this.currentTrackUrl = nextUrl;

    const prev = this.bgmAudio;
    if (!prev) {
      if (wasFadingOut && !this.musicMuted) {
        this.tryStartPlayback();
      }
      return;
    }

    if (this.loadedTrackUrl === nextUrl && !wasFadingOut) return;

    this.clearFade();
    this.bgmAudio = null;
    this.loadedTrackUrl = null;
    if (!prev.paused && !this.musicMuted) {
      this.fadingOutAudio = prev;
      this.fadeVolume(prev, 0, 320, () => {
        try {
          prev.pause();
        } catch {}
        if (this.fadingOutAudio === prev) {
          this.fadingOutAudio = null;
        }
        if (!this.musicMuted && this.currentTrackUrl === nextUrl) {
          this.tryStartPlayback();
        }
      });
    } else {
      try {
        prev.pause();
      } catch {}
      if (!this.musicMuted) this.tryStartPlayback();
    }
  }

  unlockFromGesture(): void {
    // Eagerly initialize & resume WebAudio AudioContext on first user gesture so early SFX always fire cleanly.
    if (!this.sfxMuted) {
      this.ensureCtx();
    } else if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicMuted && (this.pendingUnlock || !this.bgmAudio)) {
      this.tryStartPlayback();
    }
  }

  destroy(): void {
    this.clearFade();
    this.pendingUnlock = false;
    this.stopFadingOutAudio();
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.src = "";
      } catch {}
      this.bgmAudio = null;
      this.currentTrackUrl = null;
      this.loadedTrackUrl = null;
    }
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {}
      this.ctx = null;
      this.sfxBus = null;
      this.noiseBuffer = null;
    }
  }
}
