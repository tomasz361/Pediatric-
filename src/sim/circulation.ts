import type { Beat } from './heart';

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const gauss = (x: number, s: number) => Math.exp(-0.5 * (x / s) ** 2);

const VENOUS = 5; // mmHg, pressure the arterial tree empties towards
const RUNOFF = 0.65; // s, arterial time constant (resistance x compliance) at rest
const MAX_STROKE = 49; // mmHg added by one fully filled beat
const FILL_TAU = 0.18; // s, speed of ventricular filling
const SYSTOLE = 0.19; // s
const DELAY = 0.1; // s, QRS to arterial upstroke at the transducer

const EJECT_AREA = (() => {
  let a = 0;
  for (let i = 0; i < 1000; i++) a += Math.sin(Math.PI * ((i + 0.5) / 1000) ** 0.4) / 1000;
  return a * SYSTOLE;
})();

/**
 * Two-element windkessel. Nothing here is scripted: pressure falls after loss of capture because
 * fewer beats are ejected into an arterial tree that keeps emptying.
 */
export class Circulation {
  private p = 58;
  private meanSlow = 58;
  private contractility = 1;
  private perfusionLag = 98;
  /** Sympathetic drive, 0..1. */
  drive = 0;
  /** Oxygen saturation, %. */
  sat = 98;

  stroke(rr: number, atrialKick: boolean): number {
    const fill = 1 - Math.exp(-Math.max(0.02, rr - SYSTOLE) / FILL_TAU);
    return MAX_STROKE * fill * this.contractility * (atrialKick ? 1.07 : 0.97);
  }

  step(t: number, dt: number, beats: Beat[]): { abp: number; pleth: number } {
    let inflow = 0;
    let notch = 0;
    let pleth = 0;
    for (const b of beats) {
      const x = t - b.t - DELAY;
      if (x < 0 || x > 1.5) continue;
      if (x < SYSTOLE) inflow += (b.stroke * Math.sin(Math.PI * (x / SYSTOLE) ** 0.4)) / EJECT_AREA;
      const k = b.stroke / 38;
      notch += k * (-3 * gauss(x - SYSTOLE - 0.02, 0.014) + 3 * gauss(x - SYSTOLE - 0.07, 0.026));
      const y = x - 0.07;
      if (y > 0) pleth += k * ((y / 0.11) * Math.exp(1 - y / 0.11) + 0.22 * gauss(y - 0.27, 0.04));
    }
    const tau = RUNOFF * (1 + 0.35 * this.drive);
    this.p += dt * (inflow - (this.p - VENOUS) / tau);

    this.meanSlow += (dt / 2.5) * (this.p - this.meanSlow);
    const m = this.meanSlow;
    this.drive += (dt / 8) * (clamp((52 - m) / 20, 0, 1) - this.drive);
    // Coronary perfusion: contractility decays slowly while hypotensive, recovers faster once perfused.
    const target = clamp(1 - (45 - m) / 45, 0.55, 1);
    this.contractility += (dt / (target < this.contractility ? 25 : 10)) * (target - this.contractility);
    const satTarget = 98 - 17 * clamp((46 - m) / 20, 0, 1);
    this.perfusionLag += (dt / 6) * (satTarget - this.perfusionLag);
    this.sat += (dt / 14) * (this.perfusionLag - this.sat);

    const respiration = 1.3 * Math.sin((2 * Math.PI * t) / 2.1);
    return { abp: Math.max(0, this.p + notch + respiration), pleth };
  }
}
