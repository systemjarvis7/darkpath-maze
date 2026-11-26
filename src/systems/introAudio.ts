export interface NarrationCue {
  timeSec: number;
  text: string;
}

export const NARRATION_CUES: NarrationCue[] = [
  { timeSec: 0.4, text: 'Once, two little lights travelled together…' },
  { timeSec: 3.1, text: 'They promised they would never be apart.' },
  { timeSec: 5.6, text: 'But one day, darkness took one away.' },
  {
    timeSec: 10.2,
    text: 'Alone, the little light wandered through endless corridors, collecting tiny pieces of light along the way.',
  },
  { timeSec: 17.4, text: "It didn't know what waited beyond the maze." },
  { timeSec: 21.2, text: 'It only knew… it had to keep going.' },
  { timeSec: 25.0, text: 'Perhaps, somewhere… its light was still waiting.' },
];

/**
 * Handles cinematic intro background piano/pads, scene SFX,
 * optional local AI voice-over (/intro/narration.mp3 or .wav),
 * and Web Speech API fallback.
 */
export class IntroAudioController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private timers: number[] = [];
  private voiceAudio: HTMLAudioElement | null = null;
  private hasLocalVoiceFile = false;
  private preferredVoice: SpeechSynthesisVoice | null = null;
  private stopped = false;

  public async preload(): Promise<void> {
    // Check if a local recorded AI voice-over exists in public/intro/
    for (const url of ['/intro/narration.mp3', '/intro/narration.wav']) {
      try {
        const res = await fetch(url, { method: 'HEAD' });
        const contentType = res.headers.get('content-type') ?? '';
        if (res.ok && contentType.startsWith('audio/')) {
          const audioEl = new Audio(url);
          audioEl.preload = 'auto';
          this.voiceAudio = audioEl;
          this.hasLocalVoiceFile = true;
          break;
        }
      } catch {
        // Fallback to speechSynthesis
      }
    }

    if (!this.hasLocalVoiceFile && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const pickVoice = () => {
        const voices = window.speechSynthesis.getVoices();
        if (!voices.length) return;
        this.preferredVoice =
          voices.find(
            (v) =>
              v.lang.startsWith('en') &&
              (v.name.includes('Natural') ||
                v.name.includes('Neural') ||
                v.name.includes('Aria') ||
                v.name.includes('Jenny') ||
                v.name.includes('Samantha') ||
                v.name.includes('Google')),
          ) ??
          voices.find((v) => v.lang.startsWith('en')) ??
          voices[0];
      };
      pickVoice();
      window.speechSynthesis.onvoiceschanged = pickVoice;
    }
  }

  /**
   * Attempts to create & resume AudioContext.
   * Returns true if audio is ready to play immediately, false if blocked by autoplay policy.
   */
  public async tryUnlockAudio(): Promise<boolean> {
    if (typeof window === 'undefined') return true;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return true;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.18; // Quieter than narration
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.25;
      this.sfxGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }
    return this.ctx.state === 'running';
  }

  public start(musicVolume = 0.45, sfxVolume = 0.7): void {
    this.stopped = false;
    if (this.musicGain) {
      this.musicGain.gain.value = Math.max(0.05, musicVolume * 0.36);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.value = Math.max(0.05, sfxVolume * 0.35);
    }

    this.scheduleSoundtrack();
    this.scheduleSceneSfx();
    this.scheduleNarration();
  }

  private scheduleSoundtrack(): void {
    const ctx = this.ctx;
    const musicGain = this.musicGain;
    if (!ctx || !musicGain) return;

    // Soft atmospheric pad
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 420;
    padFilter.connect(musicGain);

    const padFreqs = [146.83, 220.0, 261.63]; // Dm7 warmth
    for (const freq of padFreqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 2.5);
      g.gain.setValueAtTime(0.18, ctx.currentTime + 25);
      g.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 30.2);
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
      osc.stop(ctx.currentTime + 30.5);
      this.activeNodes.push(osc);
    }

    // Emotional ambient piano notes across 30s (sad -> hopeful)
    const pianoNotes: Array<[number, number, number]> = [
      // Scene 1: Together (Dm9 warm)
      [0.3, 293.66, 2.2],
      [1.4, 349.23, 2.0],
      [2.5, 440.0, 2.2],
      [3.8, 523.25, 2.4],
      // Scene 2: Separation (darker minor)
      [5.5, 233.08, 2.4],
      [7.0, 293.66, 2.2],
      [8.6, 261.63, 2.2],
      // Scene 3: Journey (lonely searching)
      [10.4, 220.0, 2.2],
      [12.0, 293.66, 2.0],
      [13.6, 329.63, 2.0],
      [15.2, 349.23, 2.2],
      // Scene 4: Hope (uplifting Fmaj7 -> C -> Dsus2)
      [17.5, 349.23, 2.4],
      [19.0, 440.0, 2.4],
      [20.6, 523.25, 2.5],
      [22.4, 587.33, 2.8],
      [24.2, 659.25, 3.0],
      // Scene 5: Resolution
      [26.4, 587.33, 3.5],
    ];

    for (const [offset, freq, dur] of pianoNotes) {
      const id = window.setTimeout(() => {
        if (this.stopped || !this.ctx || !this.musicGain) return;
        this.playPianoNote(freq, dur);
      }, offset * 1000);
      this.timers.push(id);
    }
  }

  private playPianoNote(freq: number, duration: number): void {
    const ctx = this.ctx;
    const musicGain = this.musicGain;
    if (!ctx || !musicGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    const g2 = ctx.createGain();
    g2.gain.value = 0.14;

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    gain.connect(musicGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
    this.activeNodes.push(osc, osc2);
  }

  private scheduleSceneSfx(): void {
    // Scene 2: Separation storm whoosh (5.2s)
    this.timers.push(
      window.setTimeout(() => {
        if (!this.stopped) this.playStormWhoosh();
      }, 5200),
    );

    // Scene 3: Light fragment sparkles (11.5s, 13.8s, 15.6s)
    for (const ms of [11500, 13800, 15600]) {
      this.timers.push(
        window.setTimeout(() => {
          if (!this.stopped) this.playSparkle();
        }, ms),
      );
    }

    // Scene 4: Portal uplifting swell (17.5s)
    this.timers.push(
      window.setTimeout(() => {
        if (!this.stopped) this.playPortalSwell();
      }, 17500),
    );
  }

  private playStormWhoosh(): void {
    const ctx = this.ctx;
    const sfx = this.sfxGain;
    if (!ctx || !sfx) return;

    const bufferSize = ctx.sampleRate * 2.4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(160, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 1.0);
    filter.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 2.4);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 0.8);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.4);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(sfx);
    noise.start();
    this.activeNodes.push(noise);
  }

  private playSparkle(): void {
    const ctx = this.ctx;
    const sfx = this.sfxGain;
    if (!ctx || !sfx) return;
    const now = ctx.currentTime;
    [880, 1318.5, 1760].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(sfx);
      osc.start(t);
      osc.stop(t + 0.38);
      this.activeNodes.push(osc);
    });
  }

  private playPortalSwell(): void {
    const ctx = this.ctx;
    const sfx = this.sfxGain;
    if (!ctx || !sfx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 3.2);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 1.6);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.5);
    osc.connect(g);
    g.connect(sfx);
    osc.start(now);
    osc.stop(now + 3.6);
    this.activeNodes.push(osc);
  }

  private scheduleNarration(): void {
    if (this.hasLocalVoiceFile && this.voiceAudio) {
      this.voiceAudio.currentTime = 0;
      this.voiceAudio.volume = 1.0;
      this.voiceAudio.play().catch(() => {});
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    for (const cue of NARRATION_CUES) {
      const id = window.setTimeout(() => {
        if (this.stopped) return;
        const utter = new SpeechSynthesisUtterance(cue.text);
        if (this.preferredVoice) utter.voice = this.preferredVoice;
        utter.rate = 0.88;
        utter.pitch = 0.96;
        utter.volume = 1.0;
        window.speechSynthesis.speak(utter);
      }, cue.timeSec * 1000);
      this.timers.push(id);
    }
  }

  public stopAll(): void {
    this.stopped = true;
    for (const id of this.timers) {
      clearTimeout(id);
    }
    this.timers = [];

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (this.voiceAudio) {
      try {
        this.voiceAudio.pause();
        this.voiceAudio.currentTime = 0;
      } catch {
        // ignore
      }
    }

    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeNodes = [];

    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
