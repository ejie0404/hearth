// Layered WebAudio SFX & streaming HTMLAudio BGM engine with smooth fades and track-slot support.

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

/**
 * Drop additional .mp3/.ogg files into apps/web/public/audio/ and map them here.
 * Any unmapped key gracefully falls back to `main` (hearth-track.mp3) without restarting playback.
 */
export const BGM_TRACKS: Partial<Record<BgmTrackKey, string>> & { main: string } = {
  main: "/audio/hearth-track.mp3",
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private currentTrackUrl: string | null = null;
  private fadeTimer: number | null = null;
  private pendingUnlock = false;
  sfxMuted = false;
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
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol = 0.06, delay = 0, slideTo?: number): void {
    if (this.sfxMuted) return;
    const ac = this.ensureCtx();
    if (!ac) return;
    try {
      const t0 = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
      gain.gain.setValueAtTime(Math.max(0.001, vol), t0);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.01);
    } catch {}
  }

  click(): void {
    this.tone(540, 0.035, "triangle", 0.04);
  }

  hoe(): void {
    this.tone(175, 0.075, "triangle", 0.08, 0, 95);
    this.tone(110, 0.05, "sawtooth", 0.035, 0.02, 70);
  }

  water(): void {
    this.tone(420, 0.09, "sine", 0.05, 0, 680);
    this.tone(560, 0.08, "sine", 0.04, 0.05, 840);
  }

  seed(): void {
    this.tone(620, 0.045, "sine", 0.045, 0, 740);
    this.tone(760, 0.05, "triangle", 0.04, 0.04);
  }

  sickle(): void {
    this.tone(440, 0.06, "sawtooth", 0.04, 0, 210);
  }

  axe(): void {
    this.tone(195, 0.08, "square", 0.05, 0, 105);
    this.tone(130, 0.06, "triangle", 0.06, 0.02, 85);
  }

  hammer(): void {
    this.tone(290, 0.08, "square", 0.055, 0, 140);
    this.tone(640, 0.05, "triangle", 0.04, 0.01, 480);
  }

  coin(): void {
    this.tone(880, 0.06, "triangle", 0.06, 0);
    this.tone(1174, 0.11, "triangle", 0.06, 0.055);
  }

  pickup(): void {
    this.tone(587, 0.05, "triangle", 0.05, 0);
    this.tone(880, 0.075, "triangle", 0.055, 0.045);
  }

  heart(): void {
    this.tone(523, 0.07, "sine", 0.055, 0);
    this.tone(659, 0.07, "sine", 0.055, 0.06);
    this.tone(784, 0.12, "sine", 0.055, 0.12);
  }

  door(): void {
    this.tone(240, 0.07, "triangle", 0.05, 0, 180);
    this.tone(360, 0.06, "triangle", 0.04, 0.06, 420);
  }

  splash(): void {
    this.tone(320, 0.1, "sine", 0.055, 0, 190);
    this.tone(480, 0.08, "sine", 0.04, 0.04, 290);
  }

  bite(): void {
    this.tone(980, 0.07, "square", 0.06, 0);
    this.tone(1240, 0.08, "square", 0.05, 0.06);
  }

  comboStep(stepIdx: number): void {
    this.tone(520 + stepIdx * 95, 0.06, "triangle", 0.06);
  }

  catchFish(): void {
    this.tone(523, 0.07, "triangle", 0.06, 0);
    this.tone(659, 0.07, "triangle", 0.06, 0.06);
    this.tone(784, 0.07, "triangle", 0.06, 0.12);
    this.tone(1046, 0.15, "triangle", 0.065, 0.18);
  }

  morning(): void {
    this.tone(440, 0.09, "sine", 0.055, 0);
    this.tone(554, 0.09, "sine", 0.055, 0.09);
    this.tone(659, 0.16, "sine", 0.06, 0.18);
  }

  talkBlip(pitch = 1): void {
    this.tone(360 * pitch, 0.028, "triangle", 0.025);
  }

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

  private ensureBgm(url: string): HTMLAudioElement | null {
    if (typeof window === "undefined" || typeof Audio === "undefined") return null;
    if (this.bgmAudio && this.currentTrackUrl === url) {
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
    this.currentTrackUrl = url;
    return audio;
  }

  private tryStartPlayback(): void {
    if (this.musicMuted) return;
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
          .catch(() => {
            // Browser autoplay policy blocked playback before first user gesture.
            this.pendingUnlock = true;
          });
      } else {
        this.pendingUnlock = false;
        this.fadeVolume(audio, this.musicVolume, 550);
      }
    } catch {
      this.pendingUnlock = true;
    }
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicMuted = !enabled;
    if (enabled) {
      this.tryStartPlayback();
    } else {
      this.pendingUnlock = false;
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
    if (this.currentTrackUrl === nextUrl) return;
    const prev = this.bgmAudio;
    if (prev && !prev.paused && !this.musicMuted) {
      this.fadeVolume(prev, 0, 320, () => {
        try {
          prev.pause();
        } catch {}
        this.ensureBgm(nextUrl);
        if (!this.musicMuted) this.tryStartPlayback();
      });
    } else {
      this.ensureBgm(nextUrl);
      if (!this.musicMuted) this.tryStartPlayback();
    }
  }

  unlockFromGesture(): void {
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicMuted && (this.pendingUnlock || !this.bgmAudio || this.bgmAudio.paused)) {
      this.tryStartPlayback();
    }
  }

  destroy(): void {
    this.clearFade();
    this.pendingUnlock = false;
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.src = "";
      } catch {}
      this.bgmAudio = null;
      this.currentTrackUrl = null;
    }
  }
}
