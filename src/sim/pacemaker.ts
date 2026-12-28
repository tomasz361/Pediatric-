import type { PacemakerSettings } from './types';

/** Period after a paced or sensed ventricular event in which the device ignores signals. */
const V_REFRACTORY = 0.23;

/** Ventricular demand (VVI) timing. The device knows only what it delivers and senses, never whether it captured. */
export class Pacemaker {
  private lastEvent = 0;

  constructor(public settings: PacemakerSettings) {}

  /** An intrinsic R wave reached the ventricular wire. Returns true if it was sensed (which resets the timer). */
  onIntrinsic(t: number, rWave: number): boolean {
    if (t - this.lastEvent < V_REFRACTORY || rWave < this.settings.vSensitivity) return false;
    this.lastEvent = t;
    return true;
  }

  /** Returns true when a stimulus is delivered at time t. */
  step(t: number): boolean {
    const due = this.lastEvent + 60 / this.settings.rate;
    if (t < due - 1e-9) return false;
    // Keep to the ideal schedule so that sampling does not slow the rate.
    this.lastEvent = t - due < 0.005 ? due : t;
    return this.settings.vOutput > 0;
  }
}
