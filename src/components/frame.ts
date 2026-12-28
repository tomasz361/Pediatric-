import { useEffect, useRef } from 'react';

type Draw = () => void;
const draws = new Set<Draw>();

/** Called once per animation frame, after the simulation has advanced. */
export const drawAll = () => draws.forEach((d) => d());

export function useFrame(draw: Draw) {
  const latest = useRef(draw);
  latest.current = draw;
  useEffect(() => {
    const d = () => latest.current();
    draws.add(d);
    return () => void draws.delete(d);
  }, []);
}

/** Canvas sized to its box at device resolution, redrawn every frame in CSS pixels. */
export function useCanvas(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  useFrame(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    const k = Math.min(window.devicePixelRatio || 1, 2);
    if (el.width !== Math.round(w * k) || el.height !== Math.round(h * k)) {
      el.width = Math.round(w * k);
      el.height = Math.round(h * k);
    }
    const c = el.getContext('2d')!;
    c.setTransform(k, 0, 0, k, 0, 0);
    draw(c, w, h);
  });
  return ref;
}
