import { Circulation } from './circulation';
import { ecgSample } from './ecg';
import { Heart, type Beat } from './heart';
import { Pacemaker } from './pacemaker';
import type { CaptureState, PacemakerSettings, PatientConfig, SimEvent, Vitals } from './types';

export const FS = 250; // samples per second
const DT = 1 / FS;
const SIZE = FS * 40; // ring buffers hold 40 s

/** Connects pacemaker, heart, circulation and ECG. Has no knowledge of the UI or of any scenario. */
export class Simulator {
  readonly heart: Heart;
  readonly pacemaker: Pacemaker;
  readonly circulation = new Circulation();
  readonly ecg = new Float32Array(SIZE);
  readonly abp = new Float32Array(SIZE);
  readonly pleth = new Float32Array(SIZE);
  /** Last 40 s of events, oldest first. */
  events: SimEvent[] = [];
  /** Samples generated so far; sample i has time i / FS. */
  n = 0;
  lastPace = -9;
  lastSense = -9;

  private beats: Beat[] = [];
  private pWaves: number[] = [];
  private carry = 0;
  private failed = 0;
  private listeners = new Set<(e: SimEvent) => void>();

  constructor(patient: PatientConfig, settings: PacemakerSettings) {
    this.heart = new Heart({ ...patient });
    this.pacemaker = new Pacemaker({ ...settings });
  }

  get time() {
    return this.n * DT + this.carry;
  }

  on(fn: (e: SimEvent) => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  advance(seconds: number) {
    this.carry += seconds;
    while (this.carry >= DT) {
      this.carry -= DT;
      this.step();
    }
  }

  private step() {
    const t = this.n * DT;
    const { heart, pacemaker, circulation } = this;

    if (heart.sinusFires(t, circulation.drive)) {
      this.pWaves.push(t);
      this.emit({ type: 'p', t });
    }
    if (heart.escapes(t)) {
      this.beat(t, 'escape');
      if (pacemaker.onIntrinsic(t, heart.config.rWave)) {
        this.lastSense = t;
        this.emit({ type: 'sense', t });
      }
    }
    if (pacemaker.step(t)) {
      const output = pacemaker.settings.vOutput;
      const captured = heart.stimulate(t, output);
      this.lastPace = t;
      this.failed = captured ? 0 : this.failed + 1;
      this.emit({ type: 'pace', t, captured, output });
      if (captured) this.beat(t, 'paced');
    }

    const i = this.n % SIZE;
    this.ecg[i] = ecgSample(t, this.beats, this.pWaves);
    const c = circulation.step(t, DT, this.beats);
    this.abp[i] = c.abp;
    this.pleth[i] = c.pleth;
    this.n++;

    if (this.beats.length && t - this.beats[0].t > 2) this.beats.shift();
    if (this.pWaves.length && t - this.pWaves[0] > 1) this.pWaves.shift();
    if (this.events.length && t - this.events[0].t > 40) this.events.shift();
  }

  private beat(t: number, origin: Beat['origin']) {
    const sinceP = t - this.heart.lastP;
    const kick = sinceP > 0.06 && sinceP < 0.2;
    const rr = this.heart.lastRR;
    this.beats.push({ t, origin, rr, stroke: this.circulation.stroke(rr, kick) });
    this.emit({ type: 'beat', t, origin });
  }

  private emit(e: SimEvent) {
    this.events.push(e);
    for (const fn of this.listeners) fn(e);
  }

  /** Two failed stimuli in a row count as loss; the state holds until a stimulus captures. */
  get capture(): CaptureState {
    const { settings } = this.pacemaker;
    if (settings.vOutput === 0 || this.time - this.lastPace > 60 / settings.rate + 1.5) return 'not-pacing';
    return this.failed >= 2 ? 'loss' : 'capture';
  }

  vitals(): Vitals {
    const now = this.time;
    const t = this.events.filter((e) => e.type === 'beat').slice(-3).map((e) => e.t);
    let hr = 0;
    const elapsed = now - this.heart.lastBeat;
    if (t.length > 1 && elapsed < 4) {
      const mean = (t[t.length - 1] - t[0]) / (t.length - 1);
      hr = Math.round(60 / Math.max(mean, elapsed));
    }
    const len = Math.min(this.n, FS * 3.6);
    let sys = 0, dia = 999, sum = 0;
    for (let k = this.n - len; k < this.n; k++) {
      const v = this.abp[k % SIZE];
      if (v > sys) sys = v;
      if (v < dia) dia = v;
      sum += v;
    }
    const pulsatile = sys - dia > 9;
    return {
      hr, sys: Math.round(sys), dia: Math.round(dia), map: Math.round(sum / len),
      spo2: pulsatile ? Math.round(this.circulation.sat) : null,
    };
  }
}

/** Value of a ring buffer at sample index i. */
export const at = (buf: Float32Array, i: number) => buf[i % SIZE];
