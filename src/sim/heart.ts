import type { BeatOrigin, PatientConfig } from './types';

const MYOCARDIAL_REFRACTORY = 0.24;

/** Sinus node + complete AV block + ventricle that can be paced or can escape. */
export class Heart {
  lastBeat = 0;
  lastP = 0;
  /** R-R interval that ended with the latest beat. */
  lastRR = 0.5;

  constructor(public config: PatientConfig) {}

  /** Returns true if the stimulus depolarises the ventricle. */
  stimulate(t: number, output: number): boolean {
    if (output < this.config.captureThreshold || t - this.lastBeat < MYOCARDIAL_REFRACTORY) return false;
    this.depolarise(t);
    return true;
  }

  /** The escape focus fires when it has been left alone long enough. */
  escapes(t: number): boolean {
    if (this.config.escape === 'none') return false;
    const cycle = 60 / this.config.escapeRate;
    // Overdrive suppression: the faster the preceding rhythm, the longer the first pause.
    const suppression = Math.min(1, Math.max(0, (60 / this.lastRR - this.config.escapeRate) / 80));
    if (t - this.lastBeat < cycle * (1 + 0.9 * suppression)) return false;
    this.depolarise(t);
    return true;
  }

  /** Sinus rate rises with sympathetic drive (0..1). P waves never conduct. */
  sinusFires(t: number, drive: number): boolean {
    const variation = 1 + 0.02 * Math.sin(t * 1.3);
    if (t - this.lastP < (60 / (this.config.sinusRate + 22 * drive)) * variation) return false;
    this.lastP = t;
    return true;
  }

  private depolarise(t: number) {
    this.lastRR = t - this.lastBeat;
    this.lastBeat = t;
  }
}

export interface Beat {
  t: number;
  origin: BeatOrigin;
  rr: number;
  /** Stroke volume, expressed as the arterial pressure it adds (mmHg). */
  stroke: number;
}
