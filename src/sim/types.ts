export type PacingMode = 'VVI';
export type EscapeRhythm = 'junctional' | 'none';

export interface PacemakerSettings {
  mode: PacingMode;
  /** Lower rate, paces per minute. */
  rate: number;
  /** Ventricular output, mA. 0 = off. */
  vOutput: number;
  /** Ventricular sensitivity, mV. */
  vSensitivity: number;
}

export interface PatientConfig {
  /** Lowest output that depolarises the ventricle, mA. */
  captureThreshold: number;
  escape: EscapeRhythm;
  escapeRate: number;
  sinusRate: number;
  /** Amplitude of the intrinsic R wave at the epicardial wire, mV. */
  rWave: number;
}

export type BeatOrigin = 'paced' | 'escape';

export type SimEvent =
  | { type: 'pace'; t: number; captured: boolean; output: number }
  | { type: 'sense'; t: number }
  | { type: 'beat'; t: number; origin: BeatOrigin }
  | { type: 'p'; t: number };

export type CaptureState = 'capture' | 'loss' | 'not-pacing';

export interface Vitals {
  /** From QRS complexes, never from pacing spikes. 0 = no QRS. */
  hr: number;
  sys: number;
  dia: number;
  map: number;
  /** null when pulsatility is too low for the probe to read. */
  spo2: number | null;
}
