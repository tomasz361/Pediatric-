import { expect, it } from 'vitest';
import { lossOfCapture as sc } from '../src/scenarios/lossOfCapture';
import { Session } from '../src/scenarios/session';

const run = (s: Session, seconds: number) => { for (let i = 0; i < seconds * 50; i++) s.tick(0.02); };
const right = (s: Session) => { const c = s.current; if (c.kind === 'question') s.answer(c.options.findIndex((o) => o.correct)); };

it('a good run meets all four criteria', () => {
  const s = new Session(sc);
  s.begin(); right(s); s.next();
  for (const o of [5, 4, 3, 2.5]) { s.sim.pacemaker.settings.vOutput = o; run(s, 3); }
  expect(s.current.id).toBe('recognise');
  right(s); s.next();
  expect(s.current.id).toBe('restore');
  run(s, 2);
  s.sim.pacemaker.settings.vOutput = 8; run(s, 3);
  expect(s.current.id).toBe('margin');
  expect([s.lowestCaptured, s.highestFailed]).toEqual([3, 2.5]);
  s.confirm();
  expect(s.phase).toBe('done');
  expect(sc.assess(s).map((c) => c.met)).toEqual([true, true, true, true]);
  expect(s.lowest.hr).toBeLessThan(60);
});

it('wrong answers, slow rescue and a thin margin are not credited', () => {
  const s = new Session(sc);
  s.begin(); s.answer(0); s.next();
  s.sim.pacemaker.settings.vOutput = 1; run(s, 40);
  s.answer(0); s.next();
  s.sim.pacemaker.settings.vOutput = 3.5; run(s, 3);
  s.confirm();
  expect(sc.assess(s).map((c) => c.met)).toEqual([false, false, false, false]);
});
