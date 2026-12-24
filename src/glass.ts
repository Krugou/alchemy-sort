/**
 * Bottle geometry, in units of the body's half-width. The origin is the centre
 * of the base and y points down, so the mouth is at negative y.
 */
import { CAPACITY } from './engine';

export const MOUTH_Y = -6;
export const HALF_WIDTH = 1;
export const NECK = 0.64;
export const MAX_TILT = 1.78;
const FULL_Y = -4.7;

type Point = [number, number];

const INTERIOR: Point[] = (() => {
  const right: Point[] = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    right.push([0.45 + 0.55 * Math.sin(a), -0.55 + 0.55 * Math.cos(a)]);
  }
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const e = t * t * (3 - 2 * t);
    right.push([1 - (1 - NECK) * e, -4.75 - 0.6 * t]);
  }
  right.push([NECK, MOUTH_Y]);
  return [...right, ...right.map(([x, y]): Point => [-x, y]).reverse()];
})();

export const interiorPath = (() => {
  const p = new Path2D();
  INTERIOR.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
})();

export const rotate = (x: number, y: number, a: number): Point => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
];

/** Area of the part of a polygon lying below a horizontal line. */
function areaBelow(poly: Point[], level: number): number {
  let sum = 0;
  let first: Point | null = null;
  let prev: Point | null = null;
  const emit = (p: Point): void => {
    if (prev) sum += prev[0] * p[1] - p[0] * prev[1];
    else first = p;
    prev = p;
  };
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (a[1] >= level) emit(a);
    if (a[1] >= level !== b[1] >= level) {
      const t = (level - a[1]) / (b[1] - a[1]);
      emit([a[0] + (b[0] - a[0]) * t, level]);
    }
  }
  if (prev && first) sum += prev[0] * first[1] - first[0] * prev[1];
  return Math.abs(sum) / 2;
}

const UNIT_AREA = areaBelow(INTERIOR, FULL_Y) / CAPACITY;

/** y of the liquid surface (in the tilted, world-aligned frame) for each volume, given in units. */
export function surfaceLevels(volumes: number[], tilt: number): number[] {
  const poly = tilt ? INTERIOR.map(([x, y]) => rotate(x, y, tilt)) : INTERIOR;
  const ys = poly.map((p) => p[1]);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  return volumes.map((v) => {
    let lo = top;
    let hi = bottom;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      if (areaBelow(poly, mid) > v * UNIT_AREA) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  });
}

const SPILL_STEPS = 60;
/** How much liquid the bottle can hold at each tilt before it runs over the lip. */
const SPILL_TABLE = Array.from({ length: SPILL_STEPS + 1 }, (_, i) => {
  const a = (i / SPILL_STEPS) * MAX_TILT;
  const lipY = rotate(NECK, MOUTH_Y, a)[1];
  return areaBelow(INTERIOR.map(([x, y]) => rotate(x, y, a)), lipY) / UNIT_AREA;
});

/** The tilt at which this volume just reaches the lip. */
export function spillTilt(volume: number): number {
  for (let i = 1; i <= SPILL_STEPS; i++) {
    const a = SPILL_TABLE[i - 1];
    const b = SPILL_TABLE[i];
    if (b <= volume) return ((i - 1 + (a - volume) / Math.max(1e-6, a - b)) / SPILL_STEPS) * MAX_TILT;
  }
  return MAX_TILT;
}
