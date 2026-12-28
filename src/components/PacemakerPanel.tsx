import { useRef } from 'react';
import type { Simulator } from '../sim/simulator';
import type { PacemakerSettings } from '../sim/types';
import { Dial } from './Dial';
import { useFrame } from './frame';

const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => Math.round((from + i * step) * 10) / 10);

const RATES = range(30, 200, 5);
/** Fine steps at low output, where thresholds are found. 0 = off. */
const OUTPUTS = [...range(0, 1, 0.2), ...range(1.5, 10, 0.5), ...range(11, 25, 1)];

export function PacemakerPanel({ sim, onChange }: { sim: Simulator; onChange: (s: Partial<PacemakerSettings>) => void }) {
  const s = sim.pacemaker.settings;
  const pace = useRef<HTMLSpanElement>(null);
  const sense = useRef<HTMLSpanElement>(null);
  useFrame(() => {
    pace.current?.classList.toggle('on', sim.time - sim.lastPace < 0.09);
    sense.current?.classList.toggle('on', sim.time - sim.lastSense < 0.09);
  });
  return (
    <section className="pacer" aria-label="Temporary pacemaker">
      <div className="ports" aria-hidden="true"><span className="open">Atrium</span><span className="wired">Ventricle</span></div>
      <div className="case">
        <h2>Temporary pacemaker</h2>
        <div className="lights">
          <span ref={pace} className="light pace">Pace</span>
          <span ref={sense} className="light sense">Sense</span>
        </div>
        <dl className="lcd">
          <div><dt>Mode</dt><dd>{s.mode}</dd></div>
          <div><dt>Rate</dt><dd data-testid="set-rate">{s.rate}<small> /min</small></dd></div>
          <div><dt>V output</dt><dd data-testid="set-output">{s.vOutput === 0 ? 'Off' : <>{s.vOutput.toFixed(1)}<small> mA</small></>}</dd></div>
          <p>Ventricular sensitivity {s.vSensitivity.toFixed(1)} mV (fixed)</p>
        </dl>
        <div className="dials">
          <Dial id="rate" label="Rate" unit="per minute" values={RATES} value={s.rate} ticks={[30, 60, 100, 150, 200]} onChange={(rate) => onChange({ rate })} />
          <Dial id="v-output" label="V output" unit="milliamps" values={OUTPUTS} value={s.vOutput} ticks={[0, 1, 5, 10, 25]} onChange={(vOutput) => onChange({ vOutput })} />
        </div>
      </div>
    </section>
  );
}
