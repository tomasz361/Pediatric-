import { describe, expect, it } from 'vitest';
import { lossOfCapture as sc } from '../src/scenarios/lossOfCapture';
import { Simulator } from '../src/sim/simulator';
import type { PatientConfig, SimEvent } from '../src/sim/types';

const make = (patient: Partial<PatientConfig> = {}, seconds = 20) => {
  const s = new Simulator({ ...sc.patient, ...patient }, sc.settings);
  s.advance(seconds);
  return s;
};
const during = (s: Simulator, seconds: number) => {
  const got: SimEvent[] = [];
  const off = s.on((e) => got.push(e));
  s.advance(seconds);
  off();
  return got;
};
const count = (e: SimEvent[], type: SimEvent['type']) => e.filter((x) => x.type === type).length;

describe('normal ventricular pacing', () => {
  it('captures 1:1 at the set rate with plausible infant observations', () => {
    const s = make();
    const e = during(s, 60);
    expect(count(e, 'pace')).toBeGreaterThanOrEqual(129);
    expect(count(e, 'pace')).toBeLessThanOrEqual(131);
    expect(count(e, 'beat')).toBe(count(e, 'pace'));
    expect(s.capture).toBe('capture');
    const v = s.vitals();
    expect(v.hr).toBe(130);
    expect(v.sys).toBeGreaterThan(68); expect(v.sys).toBeLessThan(92);
    expect(v.map).toBeGreaterThan(50); expect(v.map).toBeLessThan(66);
    expect(v.spo2).toBe(98);
  });
  it('heart rate follows the rate control', () => {
    const s = make();
    s.pacemaker.settings.rate = 100;
    s.advance(10);
    expect(Math.abs(s.vitals().hr - 100)).toBeLessThanOrEqual(1);
  });
  it('is inhibited when the set rate is below the escape rate', () => {
    const s = make();
    s.pacemaker.settings.rate = 40;
    s.advance(10);
    const e = during(s, 20);
    expect(count(e, 'pace')).toBe(0);
    expect(count(e, 'sense')).toBeGreaterThan(14);
    expect(s.capture).toBe('not-pacing');
  });
});

describe('loss of capture', () => {
  it('captures at threshold and not one step below', () => {
    const s = make();
    s.pacemaker.settings.vOutput = 3; s.advance(5);
    expect(s.capture).toBe('capture');
    s.pacemaker.settings.vOutput = 2.5; s.advance(2);
    expect(s.capture).toBe('loss');
  });
  it('shows spikes without paced QRS, a pause, then slow escape', () => {
    const s = make();
    s.pacemaker.settings.vOutput = 1;
    const e = during(s, 30);
    const beats = e.filter((x) => x.type === 'beat');
    expect(beats.every((b) => b.type === 'beat' && b.origin === 'escape')).toBe(true);
    expect(beats[1].t - beats[0].t).toBeCloseTo(1.2, 1);
    expect(count(e, 'pace')).toBeGreaterThan(30);
    expect(s.capture).toBe('loss');
    const v = s.vitals();
    expect(v.hr).toBe(50);
    expect(v.map).toBeLessThan(42);
    expect(v.spo2).toBeLessThan(95);
  });
  it('recovers when output is restored', () => {
    const s = make();
    s.pacemaker.settings.vOutput = 1; s.advance(30);
    s.pacemaker.settings.vOutput = 8; s.advance(45);
    const v = s.vitals();
    expect(s.capture).toBe('capture');
    expect(v.hr).toBeGreaterThan(127);
    expect(v.map).toBeGreaterThan(50);
    expect(v.spo2).toBeGreaterThanOrEqual(97);
  });
  it('becomes ventricular standstill without an escape rhythm', () => {
    const s = make({ escape: 'none' });
    s.pacemaker.settings.vOutput = 1; s.advance(12);
    const v = s.vitals();
    expect(v.hr).toBe(0);
    expect(v.sys).toBeLessThan(15);
    expect(v.spo2).toBeNull();
  });
  it('a threshold rise causes loss at an unchanged output', () => {
    const s = make();
    s.heart.config.captureThreshold = 12; s.advance(3);
    expect(s.capture).toBe('loss');
  });
});
