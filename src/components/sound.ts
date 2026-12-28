let ctx: AudioContext | null = null;

const tone = (hz: number, start: number, length: number, volume: number) => {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = hz;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.008);
  g.gain.setValueAtTime(volume, t + length - 0.015);
  g.gain.linearRampToValueAtTime(0, t + length);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + length);
};

/** Must be called from a click, or browsers keep audio blocked. */
export const enableSound = () => { ctx ??= new AudioContext(); void ctx.resume(); };
/** Pitch falls with saturation, as on a bedside monitor. */
export const beep = (sat: number) => tone(880 * 2 ** ((sat - 98) / 14), 0, 0.07, 0.08);
export const alarmTone = () => [0, 0.18, 0.36].forEach((s) => tone(988, s, 0.12, 0.07));
