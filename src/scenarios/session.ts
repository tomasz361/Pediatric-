import { Simulator } from '../sim/simulator';
import type { Scenario } from './types';

/** Runs one scenario against one simulator and records what the learner did. */
export class Session {
  readonly sim: Simulator;
  phase: 'intro' | 'active' | 'done' = 'intro';
  step = 0;
  answers: Record<string, number> = {};
  log: { t: number; text: string }[] = [];

  /** Simulated seconds, excluding pauses. */
  startedAt = 0;
  finishedAt = 0;
  firstLossAt: number | null = null;
  restoredAt: number | null = null;
  timeWithoutCapture = 0;
  lowest = { hr: 999, map: 999, spo2: 100 };
  lowestCaptured: number | null = null;
  highestFailed: number | null = null;
  confirmedOutput = 0;

  private lost = false;
  private consecutive = 0;

  constructor(readonly scenario: Scenario) {
    this.sim = new Simulator(scenario.patient, scenario.settings);
    this.sim.advance(20); // displays open already full
    this.sim.on((e) => {
      if (e.type !== 'pace') return;
      this.consecutive = e.captured ? this.consecutive + 1 : 0;
      if (this.phase !== 'active') return;
      if (e.captured) this.lowestCaptured = Math.min(this.lowestCaptured ?? 99, e.output);
      else if (this.sim.capture === 'loss') this.highestFailed = Math.max(this.highestFailed ?? 0, e.output);
    });
  }

  get current() {
    return this.scenario.steps[this.step];
  }

  get elapsed() {
    return (this.phase === 'done' ? this.finishedAt : this.sim.time) - this.startedAt;
  }

  get stableCapture() {
    return this.sim.capture === 'capture' && this.consecutive >= 3;
  }

  begin() {
    this.phase = 'active';
    this.startedAt = this.sim.time;
    this.note('Exercise started');
  }

  answer(option: number) {
    const s = this.current;
    if (s.kind !== 'question' || s.id in this.answers) return;
    this.answers[s.id] = option;
    this.note(`${s.title}: ${s.options[option].correct ? 'correct' : 'incorrect'}`);
  }

  isCorrect(id: string) {
    const s = this.scenario.steps.find((x) => x.id === id);
    return s?.kind === 'question' && !!s.options[this.answers[id]]?.correct;
  }

  confirm() {
    this.confirmedOutput = this.sim.pacemaker.settings.vOutput;
    this.note(`Settings confirmed at ${this.confirmedOutput} mA`);
    this.next();
  }

  next() {
    if (this.step + 1 < this.scenario.steps.length) this.step++;
    else {
      this.phase = 'done';
      this.finishedAt = this.sim.time;
    }
  }

  tick(dt: number) {
    this.sim.advance(dt);
    if (this.phase !== 'active') return;

    if (!this.lost && this.sim.capture === 'loss') {
      this.lost = true;
      this.firstLossAt ??= this.sim.time;
      this.note(`Capture lost at ${this.sim.pacemaker.settings.vOutput} mA`);
    } else if (this.lost && this.stableCapture) {
      this.lost = false;
      this.restoredAt ??= this.sim.time;
      this.note(`Capture restored at ${this.sim.pacemaker.settings.vOutput} mA`);
    }
    if (this.lost) this.timeWithoutCapture += dt;

    const v = this.sim.vitals();
    this.lowest.hr = Math.min(this.lowest.hr, v.hr);
    this.lowest.map = Math.min(this.lowest.map, v.map);
    if (v.spo2 !== null) this.lowest.spo2 = Math.min(this.lowest.spo2, v.spo2);

    if (this.current.kind === 'task' && this.current.isDone(this)) this.next();
  }

  private note(text: string) {
    this.log.push({ t: this.sim.time - this.startedAt, text });
  }
}
