export interface Liquid {
  hex: string;
  /** Glyph drawn in a -1..1 box, for telling liquids apart without relying on colour. */
  glyph: string;
}

const circle = (r: number, cy = 0): string =>
  `M${-r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/**
 * Names are in i18n.ts, in the same order. Ordered so that the first few, used by early levels, are the easiest to tell apart.
 */
export const LIQUIDS: Liquid[] = [
  { hex: '#e23a45', glyph: 'M0 -.8L.9 .7H-.9Z' },
  { hex: '#43a5f5', glyph: 'M0 .8L.9 -.7H-.9Z' },
  { hex: '#ffd040', glyph: `${circle(0.85)}M-.1 0h.2` },
  { hex: '#0fa050', glyph: 'M0 .8L.9 -.7H-.9ZM-.8 .15H.8' },
  { hex: '#9a4df0', glyph: 'M.45 -.8A.85 .85 0 1 0 .45 .8A1.05 1.05 0 0 1 .45 -.8Z' },
  { hex: '#fb8226', glyph: 'M0 -.8L.9 .7H-.9ZM-.8 -.05H.8' },
  { hex: '#ff86c8', glyph: `${circle(0.5, -0.4)}M0 .1V.95M-.4 .55H.4` },
  { hex: '#45e3d2', glyph: 'M-.9 -.1L-.45 -.5L0 -.1L.45 -.5L.9 -.1M-.9 .5L-.45 .1L0 .5L.45 .1L.9 .5' },
  { hex: '#f0e8da', glyph: `${circle(0.85)}M-.85 0H.85` },
  { hex: '#a6e034', glyph: 'M0 -.85V.85M-.85 0H.85' },
  { hex: '#3b45c9', glyph: 'M-.7 -.7H.7V.7H-.7Z' },
  { hex: '#8d5636', glyph: 'M-.75 -.75L.75 .75M.75 -.75L-.75 .75' },
  // Not a liquid: how a layer looks while it is still in the dark.
  { hex: '#2c3a36', glyph: 'M-.5 -.45A.5 .5 0 1 1 .15 .02Q0 .12 0 .38M0 .85V.86' },
];
/** White enough to stand for steam. */
export const PEARL = 8;
export const HIDDEN = LIQUIDS.length - 1;

export const rgba = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

/** Mix towards white (amount > 0) or black (amount < 0). */
export const tint = (hex: string, amount: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const to = amount > 0 ? 255 : 0;
  const f = (v: number): number => Math.round(v + (to - v) * Math.abs(amount));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
