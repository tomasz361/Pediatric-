import type { ReactNode } from 'react';
import { spikeHeight } from '../sim/ecg';
import { at, FS, type Simulator } from '../sim/simulator';
import type { Vitals } from '../sim/types';
import { useCanvas } from './frame';

/** Alarm limits for this age group, for the clinical lead to set. */
export function alarmFor(v: Vitals): { level: 'high' | 'medium'; text: string } | null {
  if (v.hr === 0) return { level: 'high', text: 'Asystole' };
  if (v.hr < 80) return { level: 'high', text: 'Extreme bradycardia' };
  if (v.map < 40) return { level: 'high', text: 'Arterial pressure low' };
  if (v.spo2 === null) return { level: 'medium', text: 'SpO₂ no pulse signal' };
  if (v.spo2 < 92) return { level: 'medium', text: 'SpO₂ low' };
  if (v.hr < 100) return { level: 'medium', text: 'Heart rate low' };
  if (v.hr > 180) return { level: 'medium', text: 'Heart rate high' };
  return null;
}

interface TraceProps { sim: Simulator; buffer: 'ecg' | 'abp' | 'pleth'; color: string; min: number; max: number; scale?: number[]; label: string }

/** Bedside-style sweep: the trace is written left to right with an erase gap. */
function Trace({ sim, buffer, color, min, max, scale, label }: TraceProps) {
  const ref = useCanvas((c, w, h) => {
    const pps = 85, gap = 16, left = 28, span = w - left;
    const now = sim.time;
    const xOf = (t: number) => left + (((t * pps) % span) + span) % span;
    const head = xOf(now);
    const y = (v: number) => h - 5 - ((v - min) / (max - min)) * (h - 10);
    c.clearRect(0, 0, w, h);
    if (scale) {
      c.font = '500 12px Barlow, sans-serif';
      c.fillStyle = '#8d9aa0';
      c.strokeStyle = '#26343b';
      c.lineWidth = 1;
      for (const s of scale) {
        c.beginPath(); c.moveTo(left, y(s)); c.lineTo(w, y(s)); c.stroke();
        c.fillText(String(s), 0, y(s) + 4);
      }
    }
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.lineJoin = 'round';
    const buf = sim[buffer];
    c.beginPath();
    let previous = Infinity;
    const first = Math.max(0, Math.ceil((now - (span - gap) / pps) * FS));
    for (let i = first; i < sim.n; i++) {
      const x = xOf(i / FS);
      if (x < previous) c.moveTo(x, y(at(buf, i)));
      else c.lineTo(x, y(at(buf, i)));
      previous = x;
    }
    c.stroke();
    if (buffer === 'ecg') {
      c.lineWidth = 1.5;
      c.strokeStyle = '#f4f7f8';
      for (const e of sim.events) {
        if (e.type !== 'pace' || e.t < now - (span - gap) / pps) continue;
        c.beginPath(); c.moveTo(xOf(e.t), y(-0.05)); c.lineTo(xOf(e.t), y(spikeHeight(e.output))); c.stroke();
      }
    }
    c.fillStyle = color;
    c.beginPath(); c.arc(head, y(at(buf, Math.max(0, sim.n - 1))), 2.5, 0, 7); c.fill();
  });
  return <canvas ref={ref} role="img" aria-label={label} />;
}

function Reading({ name, unit, color, alert, children }: { name: string; unit: string; color: string; alert: boolean; children: ReactNode }) {
  return (
    <div className={`reading ${alert ? 'alert' : ''}`} style={{ color }}>
      <span>{name} <small>{unit}</small></span>
      {children}
    </div>
  );
}

export function Monitor({ sim, vitals: v }: { sim: Simulator; vitals: Vitals }) {
  const alarm = alarmFor(v);
  return (
    <section className="monitor" aria-label="Patient monitor">
      <div className="bar">
        <h2>Patient monitor</h2>
        <strong className={`alarm ${alarm?.level ?? ''}`} role="status">{alarm?.text ?? 'No active alarms'}</strong>
      </div>
      <div className="row">
        <Trace sim={sim} buffer="ecg" color="#62dd8c" min={-0.7} max={1.6} label="ECG waveform" />
        <Reading name="HR" unit="/min" color="#62dd8c" alert={v.hr < 100 || v.hr > 180}><b data-testid="hr">{v.hr}</b></Reading>
      </div>
      <div className="row">
        <Trace sim={sim} buffer="abp" color="#ff7468" min={0} max={100} scale={[0, 50, 100]} label="Arterial pressure waveform" />
        <Reading name="ABP" unit="mmHg" color="#ff7468" alert={v.map < 40}>
          <b className="bp" data-testid="abp">{v.sys}/{v.dia}</b><i data-testid="map">Mean {v.map}</i>
        </Reading>
      </div>
      <div className="row">
        <Trace sim={sim} buffer="pleth" color="#6cc9f5" min={-0.15} max={1.7} label="Oxygen saturation waveform" />
        <Reading name="SpO₂" unit="%" color="#6cc9f5" alert={v.spo2 === null || v.spo2 < 92}><b data-testid="spo2">{v.spo2 ?? '––'}</b></Reading>
      </div>
    </section>
  );
}
