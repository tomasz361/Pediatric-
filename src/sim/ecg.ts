import type { Beat } from './heart';

/** [centre s, width s, amplitude mV] relative to onset. Each complex is a sum of Gaussians, lead II. */
type Wave = [number, number, number];

const P_WAVE: Wave[] = [[0.03, 0.013, 0.13], [0.047, 0.012, 0.07]];
/** Epicardial right ventricular pacing: wide, notched, with a discordant T wave. */
const PACED: Wave[] = [
  [0.046, 0.014, 0.72], [0.078, 0.019, 1.02], [0.112, 0.013, 0.3], [0.146, 0.016, -0.12],
  [0.235, 0.034, -0.36], [0.27, 0.024, -0.12],
];
/** Junctional escape: narrow, normal T wave. */
const NARROW: Wave[] = [
  [0.012, 0.005, -0.1], [0.03, 0.0085, 1.15], [0.048, 0.007, -0.3], [0.235, 0.034, 0.24], [0.268, 0.022, 0.09],
];

const sum = (waves: Wave[], x: number) => {
  let v = 0;
  for (const [c, w, a] of waves) {
    const z = (x - c) / w;
    if (z > -4 && z < 4) v += a * Math.exp(-0.5 * z * z);
  }
  return v;
};

let seed = 1;
const noise = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647 - 0.5;
};

/** Surface ECG in mV. Pacing spikes are drawn separately so they stay sharp at any sweep speed. */
export function ecgSample(t: number, beats: Beat[], pWaves: number[]): number {
  let v = 0.035 * Math.sin((2 * Math.PI * t) / 2.1) + 0.02 * noise();
  for (const p of pWaves) v += sum(P_WAVE, t - p);
  for (const b of beats) v += sum(b.origin === 'paced' ? PACED : NARROW, t - b.t);
  return v;
}

/** Bigger outputs leave a bigger artefact, but the spike stays visible right down to low outputs. */
export const spikeHeight = (output: number) => 0.55 + 0.035 * output;
