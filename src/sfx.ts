import { STRINGS } from './strings';

// Sound cues. Each cue plays the first file it finds, in this order:
//   public/local/sfx/<cue>.(mp3|wav|ogg|m4a)   your own sounds, never committed
//   public/sfx/<cue>.(mp3|wav|ogg|m4a)         sounds shipped with the game
// and falls back to a small synthesised sound when there is none.

export const CUES = [
  'abertura', // title screen / start of the show
  'chamada', // a contestant is called on stage
  'montra', // a prize is presented
  'lance', // a bid is locked in
  'suspense', // loops while the price is being revealed
  'preco', // the price (or a wheel value) lands
  'vitoria', // someone wins a prize
  'acima', // every bid was over the price
  'roda-musica', // loops while the wheel is spinning fast
  'roda-tick', // each value passing the pointer, once the wheel slows down
  'roda-cem', // exactly 100 on the wheel
  'rebentou', // over 100 on the wheel
  'final', // the Montra Final is won
  'espetaculo', // the shout after a win (spoken by the browser if there is no file)
] as const;
export type Cue = (typeof CUES)[number];

const FOLDERS = ['local/sfx', 'sfx'];
const EXTENSIONS = ['mp3', 'wav', 'ogg', 'm4a'];

type Note = [freq: number, at: number, dur: number, type?: OscillatorType, gain?: number];

const up = (notes: number[], gap: number, dur: number, type: OscillatorType = 'triangle'): Note[] =>
  notes.map((f, i) => [f, i * gap, dur, type]);

const SYNTH: Record<Cue, Note[]> = {
  abertura: [...up([392, 523, 659, 784, 1047], 0.13, 0.22, 'sawtooth'), [1047, 0.7, 0.7, 'sawtooth'], [784, 0.7, 0.7, 'sawtooth'], [523, 0.7, 0.7, 'sawtooth']],
  chamada: up([659, 880], 0.12, 0.25),
  montra: up([523, 659, 784, 1047, 1319, 1568], 0.07, 0.3, 'sine'),
  lance: [[880, 0, 0.09, 'square', 0.15]],
  suspense: Array.from({ length: 16 }, (_, i): Note => [110 + (i % 2) * 8, i * 0.125, 0.11, 'sawtooth', 0.2]),
  preco: [[1319, 0, 0.6, 'sine'], [1976, 0, 0.5, 'sine', 0.15]],
  vitoria: [...up([523, 659, 784, 1047], 0.11, 0.2, 'sawtooth'), [1047, 0.5, 0.8, 'sawtooth'], [1319, 0.5, 0.8, 'sawtooth'], [1568, 0.5, 0.8, 'sawtooth']],
  acima: [[196, 0, 0.3, 'sawtooth'], [147, 0.3, 0.6, 'sawtooth']],
  // A woody clack: a sharp click on top of a short low knock.
  'roda-tick': [[2100, 0, 0.012, 'square', 0.16], [520, 0, 0.035, 'triangle', 0.3], [180, 0, 0.06, 'sine', 0.3]],
  'roda-cem': [...up([784, 988, 1175, 1568, 1976], 0.08, 0.18, 'square'), [1568, 0.45, 0.8, 'sawtooth']],
  // Arcade arpeggio over a pulsing bass.
  'roda-musica': [
    ...[523, 659, 784, 1047, 1319, 1047, 784, 659].map((f, i): Note => [f, i * 0.08, 0.07, 'square', 0.06]),
    ...[131, 131, 165, 196].map((f, i): Note => [f, i * 0.16, 0.14, 'triangle', 0.16]),
  ],
  espetaculo: [],
  rebentou: [[220, 0, 0.25, 'sawtooth'], [185, 0.25, 0.25, 'sawtooth'], [147, 0.5, 0.7, 'sawtooth']],
  final: [...up([523, 659, 784, 1047, 1319, 1568], 0.12, 0.22, 'sawtooth'), [1047, 0.8, 1.2, 'sawtooth'], [1319, 0.8, 1.2, 'sawtooth'], [1568, 0.8, 1.2, 'sawtooth'], [2093, 0.8, 1.2, 'sawtooth']],
};

export class Sfx {
  private ctx: AudioContext | null = null;
  private buffers = new Map<Cue, AudioBuffer>();
  private active = new Map<Cue, GainNode>();
  /** Settles once every cue has been looked for (loaded or not). */
  loaded: Promise<void> = Promise.resolve();

  /**
   * Creates the audio context, or wakes it. Browsers keep it silent until the
   * first click or key press, so this is called again on every gesture; sounds
   * played before that wait and start the moment it wakes.
   */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    this.ctx = new AudioContext();
    this.loaded = Promise.all(CUES.map((cue) => this.load(cue))).then(() => undefined);
  }

  isPlaying(cue: Cue): boolean {
    return this.active.has(cue);
  }

  private async load(cue: Cue): Promise<void> {
    for (const folder of FOLDERS) {
      for (const ext of EXTENSIONS) {
        try {
          const res = await fetch(`${import.meta.env.BASE_URL}${folder}/${cue}.${ext}`);
          // The dev server answers missing files with the HTML page.
          if (!res.ok || (res.headers.get('content-type') ?? '').includes('text/html')) continue;
          this.buffers.set(cue, await this.ctx!.decodeAudioData(await res.arrayBuffer()));
          return;
        } catch {
          // Try the next file.
        }
      }
    }
  }

  play(cue: Cue, { loop = false, volume = 1 } = {}): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (cue !== 'roda-tick') this.stop(cue);
    const out = ctx.createGain();
    out.gain.value = volume;
    out.connect(ctx.destination);
    const buffer = this.buffers.get(cue);
    if (!buffer && cue === 'espetaculo') {
      this.shout();
      return;
    }
    if (buffer) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = loop;
      src.connect(out);
      src.start();
    } else {
      const notes = SYNTH[cue];
      const length = Math.max(...notes.map(([, at, dur]) => at + dur));
      const repeats = loop ? Math.ceil(16 / length) : 1;
      for (let r = 0; r < repeats; r++) {
        for (const [freq, at, dur, type = 'triangle', gain = 0.22] of notes) {
          const t = ctx.currentTime + r * length + at;
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = type;
          osc.frequency.value = freq;
          // A few milliseconds of attack keeps each note from starting with a click.
          env.gain.setValueAtTime(0, t);
          env.gain.linearRampToValueAtTime(gain, t + Math.min(0.006, dur / 4));
          env.gain.exponentialRampToValueAtTime(0.001, t + dur);
          osc.connect(env).connect(out);
          osc.start(t);
          osc.stop(t + dur);
        }
      }
    }
    if (cue !== 'roda-tick') this.active.set(cue, out);
  }

  /** Glides a playing cue to a new volume over roughly `time` seconds. */
  setVolume(cue: Cue, volume: number, time = 0.1): void {
    const out = this.active.get(cue);
    if (out && this.ctx) out.gain.setTargetAtTime(volume, this.ctx.currentTime, time / 3);
  }

  /** Fades the cue out over `fade` seconds. */
  stop(cue: Cue, fade = 0.1): void {
    const out = this.active.get(cue);
    if (!out) return;
    this.setVolume(cue, 0, fade);
    setTimeout(() => out.disconnect(), fade * 1000 + 300);
    this.active.delete(cue);
  }

  /** Stand-in for the shout: the browser's own voice. */
  private shout(): void {
    if (!('speechSynthesis' in window)) return;
    const line = new SpeechSynthesisUtterance(STRINGS.shoutSpoken);
    line.lang = STRINGS.shoutLang;
    line.pitch = 1.2;
    line.rate = 0.95;
    line.volume = 1;
    window.speechSynthesis.speak(line);
  }
}
