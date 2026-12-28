import { useRef, useState, type PointerEvent } from 'react';
import { spikeHeight } from '../sim/ecg';
import { at, FS, type Simulator } from '../sim/simulator';
import type { SimEvent } from '../sim/types';
import { useCanvas } from './frame';

interface Frozen { n: number; time: number; ecg: Float32Array; events: SimEvent[] }

export function RhythmStrip({ sim }: { sim: Simulator }) {
  const [speed, setSpeed] = useState(25); // mm/s
  const [gain, setGain] = useState(10); // mm/mV
  const [markers, setMarkers] = useState(false);
  const [frozen, setFrozen] = useState<Frozen | null>(null);
  const [caliper, setCaliper] = useState<[number, number] | null>(null); // strip times
  const geometry = useRef({ w: 1, pps: 1, end: 0 });
  const dragging = useRef(false);

  const freeze = () => setFrozen({ n: sim.n, time: sim.time, ecg: sim.ecg.slice(), events: [...sim.events] });
  const release = () => { setFrozen(null); setCaliper(null); };

  const canvas = useCanvas((c, w, h) => {
    const { n, time: end, ecg, events } = frozen ?? sim;
    const mm = w < 600 ? 4 : 5;
    const pps = speed * mm;
    const x = (t: number) => w - (end - t) * pps;
    const base = Math.round(h * 0.66);
    geometry.current = { w, pps, end };

    c.fillStyle = '#fff6f3';
    c.fillRect(0, 0, w, h);
    for (const major of [false, true]) {
      c.beginPath();
      const first = Math.ceil((end - w / pps) * speed);
      for (let k = first; k <= end * speed; k++) {
        if ((k % 5 === 0) !== major) continue;
        const gx = x(k / speed);
        c.moveTo(gx, 0); c.lineTo(gx, h);
      }
      for (let k = -Math.ceil(base / mm); base + k * mm < h; k++) {
        if ((k % 5 === 0) !== major) continue;
        c.moveTo(0, base + k * mm); c.lineTo(w, base + k * mm);
      }
      c.lineWidth = 1;
      c.strokeStyle = major ? '#eba79c' : '#f8dcd6';
      c.stroke();
    }

    const y = (mv: number) => base - mv * gain * mm;
    c.strokeStyle = '#1b1a1f';
    c.lineJoin = 'round';
    c.lineWidth = 1.7;
    c.beginPath();
    const from = Math.max(0, n - Math.ceil((w / pps) * FS) - 2);
    for (let i = from; i < n; i++) c.lineTo(x(i / FS), y(at(ecg, i)));
    c.stroke();

    c.lineWidth = 1.5;
    c.font = '600 13px Barlow, sans-serif';
    c.textAlign = 'center';
    for (const e of events) {
      const ex = x(e.t);
      if (ex < -20) continue;
      if (e.type === 'pace') {
        const b = y(at(ecg, Math.round(e.t * FS)));
        c.beginPath(); c.moveTo(ex, b + 3); c.lineTo(ex, b - spikeHeight(e.output) * gain * mm); c.stroke();
      }
      if (!markers || e.type === 'beat') continue;
      const lost = e.type === 'pace' && !e.captured;
      c.fillStyle = lost ? '#c01f2e' : e.type === 'p' ? '#8a6f6b' : '#1f4f63';
      c.fillText(e.type === 'p' ? 'P' : e.type === 'sense' ? 'VS' : 'VP', ex, e.type === 'p' ? h - 10 : 18);
      if (lost) { c.beginPath(); c.arc(ex, 27, 3.5, 0, 7); c.fill(); }
    }

    if (caliper) {
      const [a, b] = [Math.min(...caliper), Math.max(...caliper)];
      c.fillStyle = 'rgba(31,79,99,.14)';
      c.fillRect(x(a), 0, x(b) - x(a), h);
      c.strokeStyle = '#1f4f63';
      c.beginPath(); c.moveTo(x(a), 0); c.lineTo(x(a), h); c.moveTo(x(b), 0); c.lineTo(x(b), h); c.stroke();
    }
  });

  const timeAt = (e: PointerEvent) => {
    const { w, pps, end } = geometry.current;
    return end - (w - (e.clientX - e.currentTarget.getBoundingClientRect().left)) / pps;
  };
  const ms = caliper ? Math.round(Math.abs(caliper[1] - caliper[0]) * 1000) : 0;

  return (
    <section className="strip" aria-label="ECG rhythm strip">
      <div className="bar">
        <h2>Lead II</h2>
        <output>
          {frozen ? (ms > 20 ? `${ms} ms, ${Math.round(60000 / ms)} per minute` : 'Frozen. Drag across the strip to measure') : markers ? 'VP stimulus, VS sensed QRS, P atrial. Red dot: no capture' : 'Live'}
        </output>
        <button onClick={() => (frozen ? release() : freeze())} aria-pressed={!!frozen}>{frozen ? 'Back to live' : 'Freeze and measure'}</button>
        <button onClick={() => setMarkers(!markers)} aria-pressed={markers}>Event markers</button>
        <button onClick={() => { setSpeed(speed === 25 ? 50 : 25); setCaliper(null); }}>{speed} mm/s</button>
        <button onClick={() => setGain(gain === 10 ? 20 : 10)}>{gain} mm/mV</button>
      </div>
      <canvas
        ref={canvas} role="img" className={frozen ? 'measuring' : ''}
        aria-label="Continuously scrolling lead II ECG with pacing spikes"
        onPointerDown={(e) => {
          if (!frozen) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragging.current = true;
          const t = timeAt(e);
          setCaliper([t, t]);
        }}
        onPointerMove={(e) => { if (dragging.current && caliper) setCaliper([caliper[0], timeAt(e)]); }}
        onPointerUp={() => { dragging.current = false; }}
        onPointerCancel={() => { dragging.current = false; }}
      />
    </section>
  );
}
