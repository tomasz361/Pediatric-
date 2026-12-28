import { useRef, type KeyboardEvent, type PointerEvent } from 'react';

interface Props { id: string; label: string; unit: string; values: number[]; value: number; ticks: number[]; onChange: (v: number) => void }

const SWEEP = 280;
const angleOf = (i: number, n: number) => -SWEEP / 2 + (SWEEP * i) / (n - 1);
const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [70 + r * Math.cos(a), 70 + r * Math.sin(a)];
};

/** Rotary control. Turn it by dragging, by keyboard, or one step at a time with the buttons. */
export function Dial({ id, label, unit, values, value, ticks, onChange }: Props) {
  const n = values.length;
  const index = values.indexOf(value);
  const drag = useRef<{ angle: number; position: number } | null>(null);
  const set = (i: number) => {
    const next = values[Math.min(n - 1, Math.max(0, i))];
    if (next !== value) onChange(next);
  };

  const pointerAngle = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return (Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180) / Math.PI;
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const a = pointerAngle(e);
    const delta = ((a - d.angle + 540) % 360) - 180;
    d.angle = a;
    d.position = Math.min(n - 1, Math.max(0, d.position + (delta / SWEEP) * (n - 1)));
    set(Math.round(d.position));
  };
  const key = (e: KeyboardEvent) => {
    const by: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5, Home: -n, End: n };
    if (!(e.key in by)) return;
    e.preventDefault();
    set(index + by[e.key]);
  };

  return (
    <div className="dial">
      <h3 id={`${id}-label`}>{label}</h3>
      <svg
        id={id} viewBox="0 0 140 140" role="slider" tabIndex={0} aria-labelledby={`${id}-label`}
        aria-valuemin={values[0]} aria-valuemax={values[n - 1]} aria-valuenow={value} aria-valuetext={`${value} ${unit}`}
        onKeyDown={key}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { angle: pointerAngle(e), position: index }; }}
        onPointerMove={move}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      >
        <defs>
          <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4d575e" /><stop offset="1" stopColor="#23292d" /></linearGradient>
        </defs>
        {ticks.map((t) => {
          const a = angleOf(values.indexOf(t), n);
          const [x1, y1] = polar(a, 47), [x2, y2] = polar(a, 52), [tx, ty] = polar(a, 62);
          return (
            <g key={t}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#5b666c" strokeWidth="1.5" />
              <text x={tx} y={ty + 4} textAnchor="middle">{t}</text>
            </g>
          );
        })}
        <circle cx="70" cy="73" r="43" fill="#aeb6b8" />
        <g transform={`rotate(${angleOf(index, n)} 70 70)`}>
          {Array.from({ length: 24 }, (_, i) => <rect key={i} x="67.5" y="27" width="5" height="6" rx="1.5" fill="#23292d" transform={`rotate(${i * 15} 70 70)`} />)}
        </g>
        <circle cx="70" cy="70" r="40" fill={`url(#${id}-g)`} />
        <circle cx="70" cy="70" r="31" fill="none" stroke="#5f6a71" />
        <line x1="70" y1="33" x2="70" y2="47" stroke="#fff" strokeWidth="4" strokeLinecap="round" transform={`rotate(${angleOf(index, n)} 70 70)`} />
      </svg>
      <div className="steps">
        <button aria-label={`Decrease ${label}`} disabled={index === 0} onClick={() => set(index - 1)}>−</button>
        <button aria-label={`Increase ${label}`} disabled={index === n - 1} onClick={() => set(index + 1)}>+</button>
      </div>
    </div>
  );
}
