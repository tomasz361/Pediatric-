import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { lossOfCapture } from '../scenarios/lossOfCapture';
import { Session } from '../scenarios/session';
import { ExercisePanel } from './ExercisePanel';
import { drawAll } from './frame';
import { alarmFor, Monitor } from './Monitor';
import { PacemakerPanel } from './PacemakerPanel';
import { RhythmStrip } from './RhythmStrip';
import { alarmTone, beep, enableSound } from './sound';

export function App() {
  const [session, setSession] = useState(() => new Session(lossOfCapture));
  const [attempt, setAttempt] = useState(0);
  const [running, setRunning] = useState(true);
  const [sound, setSound] = useState(false);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const runningRef = useRef(running);
  runningRef.current = running;

  useEffect(() => {
    let id = 0, last = performance.now(), shown = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); // a hidden tab pauses instead of jumping ahead
      last = now;
      if (runningRef.current) session.tick(dt);
      drawAll();
      if (now - shown > 200) { shown = now; refresh(); } // readings update 5 times a second, like a monitor
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [session]);

  const vitals = session.sim.vitals();
  const alarming = running && sound && alarmFor(vitals)?.level === 'high';

  useEffect(() => {
    if (!sound) return;
    return session.sim.on((e) => { if (e.type === 'beat') beep(session.sim.circulation.sat); });
  }, [sound, session]);
  useEffect(() => {
    if (!alarming) return;
    alarmTone();
    const id = setInterval(alarmTone, 2500);
    return () => clearInterval(id);
  }, [alarming]);

  const reset = useCallback(() => { setSession(new Session(lossOfCapture)); setAttempt((n) => n + 1); setRunning(true); }, []);

  return (
    <main>
      <header>
        <h1>{session.scenario.title}</h1>
        <p>Epicardial pacing simulator. For education only, not for patient care.</p>
        <nav aria-label="Simulation">
          <button onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Resume'}</button>
          <button onClick={reset}>Reset</button>
          <button aria-pressed={sound} onClick={() => { if (!sound) enableSound(); setSound(!sound); }}>{sound ? 'Sound on' : 'Sound off'}</button>
        </nav>
      </header>
      <RhythmStrip key={attempt} sim={session.sim} />
      <Monitor sim={session.sim} vitals={vitals} />
      <PacemakerPanel sim={session.sim} onChange={(s) => { Object.assign(session.sim.pacemaker.settings, s); refresh(); }} />
      <ExercisePanel session={session} refresh={refresh} onReset={reset} />
    </main>
  );
}
