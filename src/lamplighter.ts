import { holidayOn, today } from './calendar';

/** The small person who looks after the shelf, dressed for the time of year. */
export type Hat = 'cap' | 'santa' | 'elf' | 'tophat' | 'student' | 'flowers' | 'nightcap';

export interface Pose {
  x: number;
  left: boolean;
  /** Where the legs are in the stride, from -1 to 1; 0 is standing. */
  stride: number;
  hop: number;
  mood: 'calm' | 'startled' | 'smug';
  hand: [number, number];
  /** From 0 upright to 1 in a deep bow. */
  bow?: number;
  /** Raises the other arm and waves it, from -1 to 1. */
  wave?: number;
  /** On a chair that is drawn by `behind`. */
  sit?: boolean;
  /** Whatever they carry, drawn behind or in front of them, facing right. */
  behind?: (line: Line) => void;
  front?: () => void;
}

export type Line = (color: string, width: number, ...points: number[]) => void;

const TAU = Math.PI * 2;

/** Seconds that a side effect of a potion lasts. */
const HAIRY = 7;
let sprouted = -Infinity;
/** An enormous moustache, for a while. */
export function sprout(): void { sprouted = performance.now() / 1000; }

/** When everybody should be in bed. */
export const isNight = (date: Date): boolean => date.getHours() < 5;

/** A nightcap in the small hours. Otherwise a Santa hat from December until Epiphany,
 *  when Christmas ends and it turns green for the last week until St Knut's Day. A top hat on Independence Day, student caps for Vappu and flower crowns at Midsummer, as in Finland. */
export function hatFor(date: Date): Hat {
  if (isNight(date)) return 'nightcap';
  const month = date.getMonth() + 1;
  const day = date.getDate();
  if (holidayOn(date) === 'independence') return 'tophat';
  if (month === 12 || (month === 1 && day < 6)) return 'santa';
  if (month === 1 && day <= 13) return 'elf';
  if ((month === 4 && day === 30) || (month === 5 && day === 1)) return 'student';
  if (month === 6) {
    // Midsummer Day is the Saturday from the 20th to the 26th; the party starts on Friday.
    const saturday = day - ((date.getDay() + 1) % 7);
    if (saturday >= 20 && saturday <= 26 && day <= saturday + 1) return 'flowers';
    if (date.getDay() === 5 && day >= 19 && day <= 25) return 'flowers';
  }
  return 'cap';
}

export function drawLamplighter(g: CanvasRenderingContext2D, pose: Pose, hat = hatFor(today())): void {
  const { stride, mood } = pose;
  const smug = mood === 'smug';
  const pyjamas = hat === 'nightcap';
  const clock = (performance.now() / 1000) % 5.5;
  const yawn = pyjamas && mood === 'calm' && clock < 1.6 ? Math.sin((clock / 1.6) * Math.PI) : 0;
  g.save();
  g.translate(pose.x, 0);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.beginPath();
  g.ellipse(0, 0, 0.55, 0.08, 0, 0, TAU);
  g.fill();
  g.translate(0, -pose.hop - Math.abs(stride) * 0.05);
  // Drawn facing right.
  if (pose.left) g.scale(-1, 1);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const line: Line = (color, width, ...points) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    for (let k = 0; k < points.length; k += 2) g.lineTo(points[k], points[k + 1]);
    g.stroke();
  };
  const dot = (color: string, x: number, y: number, r: number): void => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  };
  if (pose.sit) {
    for (const x of [0.36, 0.46]) {
      line(pyjamas ? '#7f9cc0' : '#4b3a2c', 0.2, 0, -0.62, x, -0.6, x + 0.02, -0.12);
      line(pyjamas ? '#d98aa0' : '#2a1a10', 0.18, x + 0.02, -0.09, x + 0.15, -0.09);
    }
  } else for (const swing of [-stride, stride]) {
    const foot = swing * 0.26;
    line(pyjamas ? '#7f9cc0' : '#4b3a2c', 0.2, 0, -0.62, foot, -0.12);
    line(pyjamas ? '#d98aa0' : '#2a1a10', 0.18, foot, -0.09, foot + 0.13, -0.09);
  }
  if (pose.bow) {
    g.translate(0, -0.6);
    g.rotate(pose.bow * 1.05);
    g.translate(0, 0.6);
  }
  pose.behind?.(line);
  if (pose.wave !== undefined) {
    const x = -0.62 + pose.wave * 0.2;
    line('#7c3221', 0.19, -0.12, -1.28, -0.5, -1.5, x, -2.02);
    dot('#e9b98f', x, -2.1, 0.12);
  }

  // Coat
  g.fillStyle = pyjamas ? '#9db8d8' : '#a5482f';
  g.beginPath();
  g.moveTo(-0.2, -1.42);
  g.lineTo(0.2, -1.42);
  g.quadraticCurveTo(0.36, -0.9, 0.42, -0.46);
  g.lineTo(-0.42, -0.46);
  g.quadraticCurveTo(-0.36, -0.9, -0.2, -1.42);
  g.fill();
  if (pyjamas) for (const x of [-0.2, 0, 0.2]) line('#e9f0f8', 0.05, x * 0.6, -1.36, x * 1.4, -0.5);
  else line('#6d2b1c', 0.05, 0.12, -1.3, 0.16, -0.5);
  // Arms folded, or one hand busy
  const [hx, hy] = pose.hand;
  if (smug) {
    line('#7c3221', 0.19, -0.2, -1.22, -0.12, -0.94, 0.3, -1.02);
    line('#8f3d28', 0.17, 0.26, -1.2, 0.22, -0.9, -0.14, -1.06);
    dot('#e9b98f', 0.32, -1.02, 0.08);
  } else {
    line(pyjamas ? '#86a3c8' : '#8a3a26', 0.2, 0, -1.28, hx * 0.3, (hy - 0.92) / 2, hx, hy);
    dot('#e9b98f', hx, hy, 0.1);
  }
  dot('#e9b98f', 0.02, -1.7, 0.27);
  dot('#e9b98f', 0.29, -1.67, 0.07);
  // Scarf, trailing behind
  line('#d8a657', 0.16, -0.18, -1.43, 0.2, -1.43);
  line('#d8a657', 0.12, -0.18, -1.42, -0.42, -1.3 + stride * 0.05, -0.56, -1.12 - stride * 0.06);
  if (smug || pose.wave !== undefined) {
    if (smug) line('#20150e', 0.04, 0.08, -1.72, 0.2, -1.72);
    else dot('#20150e', 0.14, -1.73, 0.038);
    g.strokeStyle = '#20150e';
    g.lineWidth = 0.04;
    g.beginPath();
    g.arc(0.13, -1.62, 0.09, 0.2, 1.9);
    g.stroke();
  } else if (yawn > 0.15) {
    line('#20150e', 0.04, 0.08, -1.74, 0.2, -1.74);
    g.fillStyle = '#5a2a20';
    g.beginPath();
    g.ellipse(0.17, -1.58, 0.07, 0.11 * yawn, 0, 0, TAU);
    g.fill();
  } else dot('#20150e', 0.14, -1.73, mood === 'startled' ? 0.055 : 0.038);
  const hairy = performance.now() / 1000 - sprouted;
  const hair = Math.min(1, hairy / 0.35, (HAIRY - hairy) / 0.35);
  if (hair > 0) {
    g.save();
    g.translate(0.18, -1.6);
    g.scale(hair, hair);
    g.fillStyle = '#5a3320';
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, -0.06);
      g.bezierCurveTo(side * 0.25, -0.16, side * 0.42, 0.14, side * 0.68, -0.22);
      g.bezierCurveTo(side * 0.66, 0.2, side * 0.25, 0.3, 0, 0.08);
      g.fill();
    }
    g.restore();
  }
  drawHat(g, hat, line, dot, stride);
  pose.front?.();
  g.restore();
}

function drawHat(g: CanvasRenderingContext2D, hat: Hat, line: Line, dot: (color: string, x: number, y: number, r: number) => void, stride: number): void {
  const dome = (color: string): void => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, -1.8, 0.29, Math.PI, 0);
    g.closePath();
    g.fill();
  };
  if (hat === 'tophat') {
    g.fillStyle = '#1b1f26';
    g.fillRect(-0.26, -2.5, 0.52, 0.65);
    line('#1f4e9c', 0.1, -0.21, -1.96, 0.21, -1.96);
    line('#1b1f26', 0.09, -0.42, -1.85, 0.42, -1.85);
  } else if (hat === 'santa' || hat === 'elf') {
    g.fillStyle = hat === 'elf' ? '#3f8a4c' : '#c8372f';
    g.beginPath();
    g.moveTo(0.29, -1.84);
    g.bezierCurveTo(0.24, -2.3, -0.1, -2.5, -0.42, -2.2);
    g.quadraticCurveTo(-0.26, -2.14, -0.29, -1.84);
    g.fill();
    line('#f4efe4', 0.14, -0.27, -1.85, 0.28, -1.87);
    dot('#f4efe4', -0.48, -2.14 + stride * 0.03, 0.11);
  } else if (hat === 'nightcap') {
    // Long and limp, down the back
    g.fillStyle = '#86a3c8';
    g.beginPath();
    g.moveTo(0.29, -1.84);
    g.bezierCurveTo(0.2, -2.35, -0.35, -2.4, -0.6, -1.5 + stride * 0.04);
    g.quadraticCurveTo(-0.42, -1.9, -0.29, -1.84);
    g.fill();
    line('#e9f0f8', 0.12, -0.27, -1.85, 0.28, -1.87);
    dot('#e9f0f8', -0.6, -1.44 + stride * 0.04, 0.1);
  } else if (hat === 'student') {
    // White crown, black band and peak, and the badge.
    g.fillStyle = '#f4efe4';
    g.beginPath();
    g.ellipse(-0.01, -2.02, 0.39, 0.17, -0.06, 0, TAU);
    g.fill();
    line('#1a1512', 0.13, -0.24, -1.88, 0.24, -1.9);
    line('#1a1512', 0.07, 0.24, -1.86, 0.45, -1.8);
    dot('#d8a657', 0.2, -1.91, 0.05);
  } else if (hat === 'flowers') {
    dome('#8a5a34');
    line('#5d8a4a', 0.09, -0.3, -1.8, -0.02, -1.93, 0.28, -1.85);
    ['#f4efe4', '#5b8fd9', '#f3cf4e', '#e58aa8', '#f4efe4'].forEach((color, k) => {
      const x = -0.29 + k * 0.145;
      const y = -1.82 - Math.sin(((k + 0.5) / 5) * Math.PI) * 0.13;
      dot(color, x, y, 0.095);
      dot('#c98a2e', x, y, 0.033);
    });
  } else {
    dome('#4f6f5c');
    g.beginPath();
    g.roundRect(0.05, -1.87, 0.42, 0.09, 0.045);
    g.fill();
  }
}
