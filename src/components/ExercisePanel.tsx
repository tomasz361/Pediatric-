import { useEffect, useRef } from 'react';
import type { Session } from '../scenarios/session';
import type { EscapeRhythm } from '../sim/types';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function ExercisePanel({ session: s, refresh, onReset }: { session: Session; refresh: () => void; onReset: () => void }) {
  const act = (fn: () => void) => () => { fn(); refresh(); };
  const { scenario: sc } = s;
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [s, s.phase, s.step]);

  return (
    <section className="exercise" aria-label="Exercise">
      <div className="scroller" ref={body}>
        {s.phase === 'intro' && (
          <>
            <h2>The patient</h2>
            <p>{sc.presentation}</p>
            <h3>In this exercise you will</h3>
            <ul>{sc.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
            <button className="primary" onClick={act(() => s.begin())}>Start exercise</button>
            <p className="quiet">The simulation is already live. To explore freely, just turn the dials.</p>
          </>
        )}
        {s.phase === 'active' && <ActiveStep s={s} act={act} />}
        {s.phase === 'done' && <Debrief s={s} onReset={onReset} />}
      </div>
      <Instructor s={s} act={act} />
    </section>
  );
}

function ActiveStep({ s, act }: { s: Session; act: (fn: () => void) => () => void }) {
  const step = s.current;
  const chosen = s.answers[step.id];
  return (
    <>
      <div className="progress">
        <span>Step {s.step + 1} of {s.scenario.steps.length}</span>
        <span>{clock(s.elapsed)}</span>
        <progress max={s.scenario.steps.length} value={s.step + 1} aria-label="Exercise progress" />
      </div>
      <h2>{step.title}</h2>
      <p>{step.prompt}</p>
      {step.kind === 'question' && (
        <>
          <div className="options">
            {step.options.map((o, i) => {
              const state = chosen === undefined ? '' : o.correct ? 'right' : i === chosen ? 'wrong' : 'other';
              return (
                <button key={o.text} className={state} disabled={chosen !== undefined} onClick={act(() => s.answer(i))}>
                  {o.text}
                  {state === 'right' && <em>Correct answer</em>}
                  {state === 'wrong' && <em>Your answer</em>}
                </button>
              );
            })}
          </div>
          {chosen !== undefined && (
            <div aria-live="polite">
              <p>{step.options[chosen].feedback}</p>
              <button className="primary" onClick={act(() => s.next())}>Continue</button>
            </div>
          )}
        </>
      )}
      {step.kind === 'task' && <p className="quiet">This step completes by itself when the strip shows it.</p>}
      {step.kind === 'confirm' && (
        <>
          {step.hint && <p className="quiet">{step.hint(s)}</p>}
          <button className="primary" onClick={act(() => s.confirm())}>{step.action}</button>
        </>
      )}
    </>
  );
}

function Debrief({ s, onReset }: { s: Session; onReset: () => void }) {
  const criteria = s.scenario.assess(s);
  return (
    <>
      <h2>{criteria.filter((c) => c.met).length} of {criteria.length} criteria met</h2>
      <ul className="criteria">
        {criteria.map((c) => (
          <li key={c.label} className={c.met ? 'met' : 'unmet'}><b>{c.label}</b><span>{c.met ? 'Met' : 'Not met'}. {c.detail}</span></li>
        ))}
      </ul>
      <h3>Effect on the patient</h3>
      <dl className="impact">
        <div><dd>{Math.round(s.timeWithoutCapture)} s</dd><dt>without capture</dt></div>
        <div><dd>{s.lowest.hr}</dd><dt>lowest heart rate</dt></div>
        <div><dd>{s.lowest.map}</dd><dt>lowest mean ABP</dt></div>
        <div><dd>{s.lowest.spo2}%</dd><dt>lowest SpO₂</dt></div>
      </dl>
      <h3>Key learning points</h3>
      {s.scenario.teaching.map((t) => <p key={t.heading}><b>{t.heading}.</b> {t.text}</p>)}
      <h3>What you did</h3>
      <ol className="log">{s.log.map((l, i) => <li key={i}><time>{clock(l.t)}</time>{l.text}</li>)}</ol>
      <button className="primary" onClick={onReset}>Try again</button>
      <p className="quiet">Draft teaching content, pending clinical lead review.</p>
    </>
  );
}

function Instructor({ s, act }: { s: Session; act: (fn: () => void) => () => void }) {
  const patient = s.sim.heart.config;
  const output = s.sim.pacemaker.settings.vOutput;
  const rhythms: [EscapeRhythm, string][] = [['junctional', `Junctional ${patient.escapeRate}/min`], ['none', 'None (standstill)']];
  return (
    <details className="instructor">
      <summary>Instructor controls</summary>
      <label htmlFor="threshold">Capture threshold <b>{patient.captureThreshold} mA</b></label>
      <input id="threshold" type="range" min="0.5" max="20" step="0.5" value={patient.captureThreshold}
        onChange={(e) => { const v = +e.target.value; act(() => { patient.captureThreshold = v; })(); }} />
      <button disabled={output === 0 || output >= 20 || patient.captureThreshold > output}
        onClick={act(() => { patient.captureThreshold = Math.min(20, Math.floor(output) + 2); })}>
        Raise threshold above the set output
      </button>
      <fieldset>
        <legend>Escape rhythm if capture is lost</legend>
        {rhythms.map(([id, text]) => (
          <label key={id}><input type="radio" name="escape" checked={patient.escape === id} onChange={act(() => { patient.escape = id; })} />{text}</label>
        ))}
      </fieldset>
    </details>
  );
}
