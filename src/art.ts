// Drawn art. Each entry paints one sprite inside a 100 x 100 box centered on
// (0, 0). The view renders each sprite once to an offscreen canvas and reuses it.
// Keys match the icons used in data.ts; anything without an entry falls back to emoji.

type G = CanvasRenderingContext2D;
type PathFn = (g: G) => void;

export const INK = '#4a3422';
const TAU = Math.PI * 2;

// ------------------------------------------------------------- path tools

const E = (x: number, y: number, rx: number, ry: number, rot = 0): PathFn => g => {
  g.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
};

const R = (x: number, y: number, w: number, h: number, r: number): PathFn => g => {
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};

const P = (...p: number[]): PathFn => g => {
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
};

const starPath = (cx: number, cy: number, outer: number, inner: number): PathFn => g => {
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? inner : outer;
    if (i) g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
    else g.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  g.closePath();
};

const heartPath = (s = 1): PathFn => g => {
  g.moveTo(0, 32 * s);
  g.bezierCurveTo(-52 * s, -2 * s, -30 * s, -44 * s, 0, -16 * s);
  g.bezierCurveTo(30 * s, -44 * s, 52 * s, -2 * s, 0, 32 * s);
  g.closePath();
};

/** Outlines every path, then fills every path, so joined shapes share one outline. */
function shape(g: G, color: string, paths: PathFn[], lw = 5): void {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = INK;
  g.lineWidth = lw;
  for (const p of paths) {
    g.beginPath();
    p(g);
    g.stroke();
  }
  g.fillStyle = color;
  for (const p of paths) {
    g.beginPath();
    p(g);
    g.fill();
  }
}

function fill(g: G, color: string, ...paths: PathFn[]): void {
  g.fillStyle = color;
  for (const p of paths) {
    g.beginPath();
    p(g);
    g.fill();
  }
}

function line(g: G, color: string, lw: number, ...p: number[]): void {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.stroke();
}

function clip(g: G, paths: PathFn[], paint: () => void): void {
  g.save();
  g.beginPath();
  for (const p of paths) p(g);
  g.clip();
  paint();
  g.restore();
}

function eye(g: G, x: number, y: number, r = 3.4): void {
  fill(g, '#2a1d14', E(x, y, r, r * 1.1));
  fill(g, '#fff', E(x + r * 0.3, y - r * 0.4, r * 0.35, r * 0.35));
}

const blush = (g: G, x: number, y: number): void => fill(g, 'rgba(255,110,130,0.45)', E(x, y, 4.5, 2.8));

function word(g: G, text: string, x: number, y: number, size: number, color: string, outline = 0): void {
  g.font = `900 ${size}px ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (outline) {
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.lineWidth = outline;
    g.strokeText(text, x, y);
  }
  g.fillStyle = color;
  g.fillText(text, x, y);
}

// ---------------------------------------------------------------- animals

function zebra(g: G): void {
  const W = '#ffffff', D = '#3d3d49';
  line(g, INK, 4, -27, 2, -38, 10, -37, 20);
  fill(g, D, E(-37, 22, 4, 6));
  shape(g, '#dfe1ea', [R(-17, 14, 9, 26, 4), R(13, 14, 9, 26, 4)]);
  fill(g, D, R(-17, 35, 9, 5, 2), R(13, 35, 9, 5, 2));
  shape(g, D, [P(6, -36, 15, -42, 5, -22, 2, -2, -8, -4, -3, -24)]);
  const body = E(-2, 6, 28, 18), l1 = R(-25, 14, 10, 27, 4), l2 = R(4, 14, 10, 27, 4);
  const head = E(22, -18, 18, 16);
  shape(g, W, [E(10, -34, 5, 9, -0.4), E(26, -36, 5, 9, 0.2), body, l1, l2, head]);
  clip(g, [body, l1, l2], () => {
    for (const x of [-22, -12, -2, 8]) line(g, D, 5, x, -14, x - 5, 12);
    for (const x of [-25, 4]) for (const y of [24, 31]) line(g, D, 3.5, x, y, x + 10, y);
  });
  clip(g, [head], () => {
    line(g, D, 4, 10, -38, 14, -25);
    line(g, D, 4, 19, -40, 21, -27);
    line(g, D, 4, 28, -38, 28, -28);
  });
  fill(g, D, R(-25, 36, 10, 6, 2), R(4, 36, 10, 6, 2));
  shape(g, '#5b5b68', [E(35, -9, 9, 8)], 4);
  fill(g, '#2a1d14', E(39, -10, 1.4, 2));
  fill(g, '#f7b6c2', E(10, -34, 2.2, 5, -0.4), E(26, -36, 2.2, 5, 0.2));
  eye(g, 24, -19);
  blush(g, 17, -9);
}

function giraffe(g: G): void {
  const Y = '#f8c94e', S = '#b8722c', L = '#fde9b0';
  line(g, INK, 4, -25, 12, -33, 24);
  fill(g, S, E(-33, 27, 3, 5));
  shape(g, '#e2b23a', [R(-15, 22, 7, 24, 3), R(7, 22, 7, 24, 3)]);
  fill(g, S, R(-15, 42, 7, 4, 2), R(7, 42, 7, 4, 2));
  line(g, INK, 4.5, 14, -42, 13, -50);
  line(g, INK, 4.5, 23, -42, 24, -50);
  shape(g, S, [E(13, -52, 3, 3), E(24, -52, 3, 3)], 3);
  const body = E(-6, 16, 22, 14), neck = P(2, 8, 11, -34, 25, -34, 20, 12);
  const l1 = R(-23, 22, 8, 25, 3), l2 = R(0, 22, 8, 25, 3);
  shape(g, Y, [E(7, -41, 7, 4, -0.5), body, neck, l1, l2, E(19, -36, 13, 10)]);
  clip(g, [body, neck], () => {
    fill(g, S, E(-16, 10, 6, 5), E(-4, 19, 6, 5), E(6, 8, 5, 5), E(-12, 26, 4, 3),
      E(11, -5, 4, 5), E(15, -19, 4, 5), E(12, 21, 4, 4), E(-24, 20, 4, 4));
  });
  fill(g, S, R(-23, 43, 8, 4, 2), R(0, 43, 8, 4, 2));
  shape(g, L, [E(28, -32, 8, 6)], 4);
  fill(g, '#2a1d14', E(32, -33, 1.2, 1.6));
  eye(g, 19, -38, 3);
  blush(g, 14, -31);
}

function lion(g: G): void {
  const Gd = '#f3b853', M = '#a55a1e', L = '#fde3ad';
  g.lineCap = 'round';
  for (const [c, w] of [[INK, 8], [Gd, 4]] as [string, number][]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(-28, 6);
    g.quadraticCurveTo(-46, 2, -40, -14);
    g.stroke();
  }
  shape(g, M, [E(-40, -17, 5, 6)], 4);
  shape(g, '#d9a03d', [R(-16, 16, 9, 22, 4), R(10, 16, 9, 22, 4)]);
  shape(g, Gd, [E(-6, 10, 26, 16), R(-26, 16, 11, 23, 5), R(0, 16, 11, 23, 5)]);
  const mane: PathFn[] = [E(20, -10, 20, 20)];
  for (let i = 0; i < 10; i++) mane.push(E(20 + 19 * Math.cos((i * TAU) / 10), -10 + 19 * Math.sin((i * TAU) / 10), 9, 9));
  shape(g, M, mane);
  shape(g, Gd, [E(7, -26, 6, 6), E(33, -26, 6, 6)], 4);
  fill(g, '#f7b6c2', E(7, -26, 2.8, 2.8), E(33, -26, 2.8, 2.8));
  shape(g, Gd, [E(20, -10, 15, 14)], 4);
  fill(g, L, E(20, -3, 9, 6.5));
  fill(g, M, P(16.5, -8, 23.5, -8, 20, -3.5));
  g.strokeStyle = INK;
  g.lineWidth = 1.8;
  g.beginPath();
  g.arc(17.2, -2.5, 2.8, 0, Math.PI);
  g.stroke();
  g.beginPath();
  g.arc(22.8, -2.5, 2.8, 0, Math.PI);
  g.stroke();
  eye(g, 13, -14, 2.8);
  eye(g, 27, -14, 2.8);
  blush(g, 9, -6);
  blush(g, 31, -6);
}

// ----------------------------------------------------------------- people

interface Look {
  skin: string;
  hair: string;
  shirt: string;
  style: 'short' | 'long' | 'bun' | 'cap';
  pants?: string;
  vet?: boolean;
}

function person(g: G, o: Look): void {
  shape(g, o.pants ?? '#4b5d8a', [R(-11, 26, 9, 18, 3), R(2, 26, 9, 18, 3)], 4);
  fill(g, '#3a2a20', R(-12, 41, 11, 5, 2), R(1, 41, 11, 5, 2));
  shape(g, o.shirt, [E(-17, 16, 5, 10, 0.25), E(17, 16, 5, 10, -0.25), R(-14, 2, 28, 28, 9)], 4);
  fill(g, o.skin, E(-19, 25, 3.6, 3.6), E(19, 25, 3.6, 3.6));
  if (o.vet) {
    fill(g, '#e5484d', R(-3, 9, 6, 15, 1.5), R(-7.5, 13.5, 15, 6, 1.5));
  }
  if (o.style === 'long') shape(g, o.hair, [R(-21, -31, 42, 36, 15)], 4);
  if (o.style === 'bun') shape(g, o.hair, [E(0, -34, 8, 7)], 4);
  const head = E(0, -14, 18, 17);
  shape(g, o.skin, [head], 4);
  clip(g, [head], () => fill(g, o.hair, o.style === 'cap' ? R(-20, -34, 40, 13, 0) : E(0, -29, 22, 13)));
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.beginPath();
  head(g);
  g.stroke();
  if (o.style === 'cap') {
    shape(g, '#e94f4f', [g2 => {
      g2.moveTo(-18, -21);
      g2.arc(0, -21, 18, Math.PI, 0);
      g2.closePath();
    }, R(-2, -24, 26, 6, 3)], 4);
  }
  fill(g, '#2a1d14', E(-6, -12, 2.4, 3), E(6, -12, 2.4, 3));
  g.strokeStyle = '#2a1d14';
  g.lineWidth = 2;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(0, -8, 5, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();
  blush(g, -11, -6);
  blush(g, 11, -6);
}

// ------------------------------------------------------------------ icons

function face(g: G, color: string): void {
  shape(g, color, [E(0, 0, 36, 36)]);
  fill(g, 'rgba(255,255,255,0.35)', E(-12, -18, 12, 7, -0.5));
}

function pointer(g: G): void {
  shape(g, '#f6c9a0', [R(-6, -46, 13, 52, 6.5), E(-21, 8, 7, 12, -0.6), R(-16, -8, 34, 40, 12)]);
  line(g, 'rgba(74,52,34,0.5)', 2, 8, -4, 8, 6);
  shape(g, '#4db6e6', [R(-17, 28, 36, 13, 5)], 4);
}

function sparkle(g: G, x: number, y: number, r: number): void {
  shape(g, '#ffe66d', [P(x, y - r, x + r * 0.28, y - r * 0.28, x + r, y, x + r * 0.28, y + r * 0.28,
    x, y + r, x - r * 0.28, y + r * 0.28, x - r, y, x - r * 0.28, y - r * 0.28)], 3);
}

export const ART: Record<string, (g: G) => void> = {
  '🦓': zebra,
  '🦒': giraffe,
  '🦁': lion,

  '🧒': g => person(g, { skin: '#f2c79b', hair: '#7a4a22', shirt: '#ff8a5c', style: 'short' }),
  '👧': g => person(g, { skin: '#f6d2ad', hair: '#e0a63b', shirt: '#f37ab0', style: 'long' }),
  '👦': g => person(g, { skin: '#c98d5e', hair: '#2b2017', shirt: '#4db6e6', style: 'cap' }),
  '👩': g => person(g, { skin: '#8d5a3b', hair: '#1f1612', shirt: '#7ccf7a', style: 'long' }),
  '👨': g => person(g, { skin: '#f2c79b', hair: '#3b2a1c', shirt: '#f5c542', style: 'short', pants: '#6b5b4b' }),
  '👵': g => person(g, { skin: '#f0cdb0', hair: '#dcdce2', shirt: '#b48ae0', style: 'bun' }),
  '👩‍⚕️': g => person(g, { skin: '#e8b88e', hair: '#6b3f1e', shirt: '#ffffff', style: 'bun', pants: '#3aa6a6', vet: true }),

  '🏠': g => {
    shape(g, '#c98b4f', [R(-24, -4, 48, 36, 4)]);
    line(g, '#a06a35', 2.5, -8, 0, -8, 30);
    line(g, '#a06a35', 2.5, 8, 0, 8, 30);
    clip(g, [R(-24, -4, 48, 36, 4)], () => fill(g, '#4f331a', R(-9, 8, 18, 34, 9)));
    shape(g, '#d4573f', [P(-34, 0, 0, -34, 34, 0)]);
    line(g, '#ee8a72', 3.5, -19, -9, -2, -26);
  },
  '🌾': g => {
    shape(g, '#f2cf5b', [R(-26, -16, 52, 34, 8)]);
    for (const x of [-18, -2, 14, 20, -22]) line(g, '#d9b040', 2, x, -8 + (x % 5), x + 6, 6 + (x % 7));
    line(g, '#b9892d', 4.5, -10, -15, -10, 17);
    line(g, '#b9892d', 4.5, 10, -15, 10, 17);
  },
  '🌿': g => {
    line(g, INK, 7, -20, 26, 16, -26);
    line(g, '#5c8a3a', 3.5, -20, 26, 16, -26);
    const leaves: [number, number, number][] = [[-14, 6, -0.2], [4, 18, 0.9], [-4, -14, -1.0], [20, -6, 0.3], [18, -30, -0.8]];
    shape(g, '#7ccf5a', leaves.map(([x, y, r]) => E(x, y, 13, 7, r)), 4);
    for (const [x, y, r] of leaves) line(g, '#5aa83f', 1.8, x - 8 * Math.cos(r), y - 8 * Math.sin(r), x + 8 * Math.cos(r), y + 8 * Math.sin(r));
  },
  '🍖': g => {
    g.rotate(-0.55);
    shape(g, '#fffaf0', [R(10, -4, 30, 8, 4), E(41, -5, 6, 6), E(41, 5, 6, 6)], 4);
    shape(g, '#c8553d', [E(-8, 0, 24, 18)]);
    fill(g, '#e58a70', E(-14, -6, 9, 6, -0.3));
  },
  '🌳': g => {
    shape(g, '#9b6a3c', [R(-6, 10, 12, 32, 3)]);
    shape(g, '#5fb548', [E(-16, -6, 18, 16), E(16, -6, 18, 16), E(0, -24, 20, 18), E(0, 0, 20, 14)]);
    fill(g, '#8fd96b', E(-8, -28, 7, 5, -0.4), E(-21, -10, 5, 4, -0.4), E(14, -14, 5, 4, -0.4));
  },
  '⛰️': g => {
    shape(g, '#a9aeb8', [P(-34, 30, -26, -6, -8, -28, 12, -18, 30, 6, 36, 30)]);
    fill(g, '#cdd2dc', P(-8, -28, 12, -18, 4, 2, -14, -4));
    shape(g, '#8f95a1', [P(8, 30, 14, 12, 28, 10, 38, 30)], 4);
  },
  '💩': g => {
    shape(g, '#8b5a2b', [E(0, 22, 24, 11), E(0, 8, 17, 10), E(1, -6, 10, 9), E(4, -16, 4, 5)]);
    fill(g, '#a8703a', E(-8, 18, 8, 3), E(-5, 5, 6, 2.5));
    fill(g, '#fff', E(-6, 10, 4, 4.5), E(7, 10, 4, 4.5));
    fill(g, '#2a1d14', E(-5, 11, 2, 2.4), E(8, 11, 2, 2.4));
  },
  '❤️': g => {
    shape(g, '#f0485a', [heartPath()], 6);
    fill(g, 'rgba(255,255,255,0.55)', E(-15, -14, 7, 4.5, -0.6));
  },
  '💖': g => {
    shape(g, '#ff7eb6', [heartPath()], 6);
    fill(g, 'rgba(255,255,255,0.6)', E(-15, -14, 7, 4.5, -0.6));
    sparkle(g, 30, -30, 12);
  },
  '💕': g => {
    g.save();
    g.translate(-14, 10);
    g.scale(0.7, 0.7);
    shape(g, '#ff7eb6', [heartPath()], 7);
    g.restore();
    g.translate(18, -16);
    g.scale(0.5, 0.5);
    shape(g, '#f0485a', [heartPath()], 9);
  },
  '⭐': g => {
    shape(g, '#ffd23f', [starPath(0, 2, 40, 18)], 6);
    fill(g, 'rgba(255,255,255,0.55)', E(-8, -12, 7, 4, -0.5));
  },
  '⛩️': g => {
    shape(g, '#b5793f', [R(-40, -6, 13, 52, 3), R(27, -6, 13, 52, 3)]);
    shape(g, '#e5533d', [R(-47, -42, 94, 32, 11)]);
    fill(g, 'rgba(255,255,255,0.25)', R(-41, -38, 82, 8, 4));
    word(g, 'ZOO', 0, -25, 25, '#fff');
  },
  '🥤': g => {
    line(g, INK, 8, 4, -18, 13, -44);
    line(g, '#4dc3ff', 4, 4, -18, 13, -44);
    const cup = P(-16, -14, 16, -14, 11, 34, -11, 34);
    shape(g, '#ff6b6b', [cup]);
    clip(g, [cup], () => fill(g, '#fff', R(-20, 2, 40, 12, 0)));
    shape(g, '#fff', [R(-19, -20, 38, 8, 3)], 4);
  },
  stand: g => {
    shape(g, '#f6e1b5', [R(-34, -14, 68, 54, 5)]);
    fill(g, '#d9a066', R(-34, 12, 68, 28, 5));
    line(g, INK, 2.5, -34, 12, 34, 12);
    const awning = P(-44, -10, -34, -38, 34, -38, 44, -10);
    shape(g, '#fff', [awning]);
    clip(g, [awning], () => {
      for (let i = 0; i < 4; i++) fill(g, '#f0485a', P(-44 + i * 24, -8, -36 + i * 20, -40, -26 + i * 20, -40, -32 + i * 24, -8));
    });
    g.save();
    g.translate(0, 2);
    g.scale(0.42, 0.42);
    ART['🥤'](g);
    g.restore();
  },
  '🤩': g => {
    face(g, '#ffd23f');
    shape(g, '#ff8a00', [starPath(-14, -7, 11, 5), starPath(14, -7, 11, 5)], 2.5);
    g.fillStyle = '#7a2e1d';
    g.beginPath();
    g.arc(0, 8, 16, 0, Math.PI);
    g.closePath();
    g.fill();
    fill(g, '#ff8fa3', E(0, 19, 8, 4));
  },
  '🤢': g => {
    face(g, '#9bd16b');
    line(g, INK, 3.5, -20, -12, -8, -7);
    line(g, INK, 3.5, 20, -12, 8, -7);
    fill(g, '#2a1d14', E(-13, -3, 3, 3.5), E(13, -3, 3, 3.5));
    line(g, INK, 4, -14, 16, -7, 11, 0, 16, 7, 11, 14, 16);
  },
  '😇': g => {
    shape(g, '#fff', [E(-20, 12, 19, 11, 0.5), E(20, 12, 19, 11, -0.5), E(0, 14, 14, 16)]);
    fill(g, '#2a1d14', E(-5, 12, 2, 2.6), E(5, 12, 2, 2.6));
    g.lineWidth = 11;
    g.strokeStyle = INK;
    g.beginPath();
    g.ellipse(0, -22, 20, 7, 0, 0, TAU);
    g.stroke();
    g.lineWidth = 6;
    g.strokeStyle = '#f7c531';
    g.stroke();
  },
  '❓': g => word(g, '?', 0, 4, 84, '#3d7dd8', 7),
  '❔': g => word(g, '?', 0, 4, 84, '#a6adb8', 7),
  '❗': g => word(g, '!', 0, 4, 84, '#e5484d', 7),
  '✅': g => {
    shape(g, '#3fb950', [E(0, 0, 36, 36)]);
    line(g, '#fff', 10, -16, 2, -4, 14, 18, -12);
  },
  '❌': g => {
    for (const [c, w] of [[INK, 23], ['#e5484d', 14]] as [string, number][]) {
      line(g, c, w, -24, -24, 24, 24);
      line(g, c, w, 24, -24, -24, 24);
    }
  },
  '🚫': g => {
    for (const [c, w] of [[INK, 19], ['#e5484d', 11]] as [string, number][]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, 30, 0, TAU);
      g.stroke();
      line(g, c, w, -21, -21, 21, 21);
    }
  },
  '🔒': g => {
    for (const [c, w] of [[INK, 14], ['#aab1bd', 7]] as [string, number][]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.lineCap = 'butt';
      g.beginPath();
      g.moveTo(-14, -4);
      g.lineTo(-14, -14);
      g.arc(0, -14, 14, Math.PI, 0);
      g.lineTo(14, -4);
      g.stroke();
    }
    shape(g, '#f7c531', [R(-24, -6, 48, 38, 8)]);
    fill(g, INK, E(0, 9, 5, 5), R(-2.5, 10, 5, 13, 2));
  },
  '🔄': g => {
    const a0 = -0.3 * Math.PI, a1 = 1.25 * Math.PI, r = 24;
    for (const [c, w] of [[INK, 16], ['#3d9be9', 9]] as [string, number][]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(0, 0, r, a0, a1);
      g.stroke();
    }
    const px = r * Math.cos(a1), py = r * Math.sin(a1), tx = -Math.sin(a1), ty = Math.cos(a1);
    const nx = Math.cos(a1), ny = Math.sin(a1);
    shape(g, '#3d9be9', [P(px + tx * 18, py + ty * 18, px + nx * 15, py + ny * 15, px - nx * 15, py - ny * 15)], 5);
  },
  '⏭️': g => shape(g, '#ff9f1c', [P(-30, -24, -4, 0, -30, 24), P(-4, -24, 22, 0, -4, 24), R(24, -24, 9, 48, 3)]),
  '✋': g => shape(g, '#f6c9a0', [R(-17, -30, 8.5, 34, 4), R(-8, -38, 8.5, 42, 4), R(1, -36, 8.5, 40, 4),
    R(10, -28, 8.5, 32, 4), E(-25, 8, 6, 13, -0.7), R(-18, -6, 37, 42, 13)]),
  '👆': pointer,
  '👇': g => {
    g.rotate(Math.PI);
    pointer(g);
  },
  '💊': g => {
    shape(g, '#fff', [E(0, 0, 32, 32)]);
    fill(g, '#e5484d', R(-7, -21, 14, 42, 3), R(-21, -7, 42, 14, 3));
  },
  '✨': g => {
    sparkle(g, -8, 4, 26);
    sparkle(g, 24, -22, 13);
    sparkle(g, 22, 24, 9);
  },
  '🎉': g => {
    const colors = ['#f0485a', '#4db6e6', '#7ccf5a', '#b48ae0', '#ff9f1c', '#ff7eb6'];
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12, r = i % 2 ? 40 : 30;
      g.save();
      g.translate(r * Math.cos(a), r * Math.sin(a));
      g.rotate(a * 2.3);
      fill(g, colors[i % colors.length], R(-5, -2.5, 10, 5, 2));
      g.restore();
    }
    shape(g, '#ffd23f', [starPath(0, 1, 24, 11)], 5);
  },
  '🏆': g => {
    for (const x of [-24, 24]) {
      for (const [c, w] of [[INK, 11], ['#f7c531', 5]] as [string, number][]) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.ellipse(x, -16, 9, 11, 0, 0, TAU);
        g.stroke();
      }
    }
    shape(g, '#ffd23f', [P(-22, -36, 22, -36, 14, 6, -14, 6), R(-5, 4, 10, 18, 2), R(-18, 20, 36, 12, 4)]);
    fill(g, 'rgba(255,255,255,0.5)', R(-14, -30, 6, 24, 3));
  },

  // Scenery and build-bar pictures.
  bush: g => {
    shape(g, '#4f9d4a', [E(-18, 8, 20, 18), E(18, 8, 20, 18), E(0, -8, 22, 20)], 4);
    fill(g, '#7cc96b', E(-8, -14, 8, 5, -0.4), E(-24, 0, 5, 4, -0.4), E(14, 0, 5, 4, -0.4));
  },
  tuft: g => {
    line(g, '#7fc265', 6, -12, 20, -18, -2);
    line(g, '#8fd175', 6, 0, 20, 0, -12);
    line(g, '#7fc265', 6, 12, 20, 18, -2);
  },
  flower: g => {
    line(g, '#6fb85a', 5, 0, 26, 0, 0);
    for (let i = 0; i < 5; i++) fill(g, '#fff', E(12 * Math.cos((i * TAU) / 5 - 1.57), -6 + 12 * Math.sin((i * TAU) / 5 - 1.57), 8, 8));
    fill(g, '#ffd23f', E(0, -6, 6, 6));
  },
  bowl: g => {
    shape(g, '#5b9be0', [P(-30, -4, 30, -4, 20, 22, -20, 22)]);
    shape(g, '#9ccaf7', [E(0, -4, 30, 8)], 4);
    fill(g, '#3f78b8', E(0, -3, 23, 4.5));
  },
  'hab:grass': g => {
    shape(g, '#6fc24f', [R(-30, -30, 60, 60, 13)], 9);
    g.strokeStyle = '#c98b4f';
    g.lineWidth = 4;
    g.beginPath();
    R(-30, -30, 60, 60, 13)(g);
    g.stroke();
    fill(g, '#8fd96b', E(-10, -8, 9, 5), E(12, 12, 8, 4));
  },
  path: g => {
    shape(g, '#ecd9a6', [R(-30, -30, 60, 60, 10)]);
    fill(g, '#d2b983', E(-12, -10, 5, 4), E(10, -14, 4, 3), E(14, 10, 6, 4), E(-10, 14, 4, 3), E(0, 0, 3, 3));
  },
};

// ------------------------------------------------- milestone 6 to 8 art

function twoTone(g: G, color: string, w1: number, w2: number, path: () => void): void {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [c, w] of [[INK, w1], [color, w2]] as [string, number][]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    path();
    g.stroke();
  }
}

function meerkat(g: G): void {
  const Tn = '#d9a86c', Lt = '#f3d9ae', Dk = '#5a3a22';
  line(g, INK, 9, -8, 30, -28, 38);
  line(g, Tn, 5, -8, 30, -28, 38);
  fill(g, Dk, E(-29, 38, 3.5, 3.5));
  shape(g, Tn, [E(-9, 37, 8, 4.5), E(9, 37, 8, 4.5)], 4);
  shape(g, Dk, [E(-10, -35, 4.5, 4.5), E(14, -36, 4.5, 4.5)], 3);
  shape(g, Tn, [E(0, 10, 14, 27), E(2, -26, 15, 13)]);
  fill(g, Lt, E(2, 12, 8.5, 19));
  shape(g, Tn, [E(-11, 4, 4, 10, 0.35), E(14, 4, 4, 10, -0.35)], 4);
  fill(g, Dk, E(-4, -27, 5, 5.5), E(9, -27, 5, 5.5));
  fill(g, '#fff', E(-3, -28.5, 1.7, 1.7), E(10, -28.5, 1.7, 1.7));
  fill(g, Lt, E(8, -19, 7, 5));
  fill(g, Dk, E(13, -20.5, 2.4, 1.9));
}

function camel(g: G): void {
  const C = '#d9a45b', D = '#c08a42', L = '#efcf9a';
  line(g, INK, 4, -29, 6, -36, 16);
  fill(g, '#9b6a2c', E(-36, 18, 3, 4));
  shape(g, D, [R(-16, 16, 7, 26, 3), R(10, 16, 7, 26, 3)]);
  shape(g, C, [E(20, -36, 3, 5, -0.5), E(-6, -6, 14, 13), E(-4, 10, 26, 14), P(10, 8, 21, -26, 32, -26, 24, 12),
    R(-25, 16, 8, 27, 3), R(2, 16, 8, 27, 3), E(30, -30, 12, 8.5)]);
  fill(g, '#b9823d', E(-6, -16, 8, 4));
  fill(g, '#8b5a2b', R(-25, 39, 8, 4, 2), R(2, 39, 8, 4, 2));
  shape(g, L, [E(38, -27, 6.5, 5.5)], 4);
  fill(g, '#2a1d14', E(42, -28, 1.2, 1.6));
  eye(g, 29, -32, 2.8);
  blush(g, 25, -25);
}

function penguin(g: G): void {
  const D = '#2f3542';
  shape(g, '#ff9f1c', [E(-9, 38, 9, 4.5), E(9, 38, 9, 4.5)], 4);
  shape(g, D, [E(-21, 8, 6, 16, 0.25), E(21, 8, 6, 16, -0.25), E(0, 8, 22, 29), E(0, -22, 17, 15)]);
  fill(g, '#fff', E(2, 12, 14.5, 22), E(4, -19, 11, 9));
  shape(g, '#ff9f1c', [P(12, -21, 26, -16, 12, -12)], 4);
  eye(g, 6, -24, 3);
  blush(g, 0, -14);
}

function polarbear(g: G): void {
  const W = '#f6f8fc', S = '#dde3ee';
  shape(g, W, [E(-31, 4, 4.5, 4.5)], 4);
  shape(g, S, [R(-16, 16, 10, 22, 5), R(10, 16, 10, 22, 5)]);
  shape(g, W, [E(13, -23, 5.5, 5.5), E(34, -23, 5.5, 5.5)], 4);
  fill(g, '#f7b6c2', E(13, -23, 2.6, 2.6), E(34, -23, 2.6, 2.6));
  shape(g, W, [E(-4, 10, 28, 17), R(-27, 16, 12, 23, 6), R(2, 16, 12, 23, 6), E(24, -10, 16, 14)]);
  fill(g, S, E(32, -5, 8.5, 6.5));
  fill(g, '#2a1d14', E(37, -8, 3.2, 2.4));
  line(g, INK, 1.8, 35, -5, 35, -2);
  eye(g, 23, -14, 2.8);
  blush(g, 17, -6);
}

function otter(g: G): void {
  const B = '#8b5e3c', L = '#e3c79f';
  shape(g, B, [P(-26, 8, -50, 20, -46, 28, -22, 20)]);
  shape(g, '#774d2f', [R(-14, 18, 9, 14, 4), R(12, 18, 9, 14, 4)], 4);
  shape(g, B, [E(14, -17, 4, 4), E(33, -17, 4, 4)], 4);
  shape(g, B, [E(-2, 12, 28, 12), R(-22, 18, 10, 15, 5), R(4, 18, 10, 15, 5), E(24, -6, 15, 13)]);
  fill(g, L, E(0, 17, 18, 5.5), E(28, -1, 9.5, 7.5));
  fill(g, '#2a1d14', E(34, -5, 3, 2.2));
  line(g, INK, 1.2, 31, 0, 41, 2);
  line(g, INK, 1.2, 31, -1, 41, -3);
  eye(g, 24, -10, 2.8);
  blush(g, 18, -2);
}

function monkey(g: G): void {
  const B = '#9b6a3c', L = '#f3d2a6';
  twoTone(g, B, 8, 4, () => {
    g.moveTo(-10, 28);
    g.quadraticCurveTo(-36, 32, -32, 10);
    g.quadraticCurveTo(-30, 0, -22, 6);
  });
  shape(g, L, [E(-18, -14, 6.5, 6.5), E(18, -14, 6.5, 6.5)], 4);
  shape(g, B, [E(-16, 8, 5, 13, 0.6), E(16, 8, 5, 13, -0.6), E(0, 18, 13, 17), E(-7, 36, 7, 4), E(7, 36, 7, 4), E(0, -14, 17, 15)]);
  fill(g, L, E(0, -10, 12, 10.5), E(0, 20, 7, 10));
  fill(g, '#2a1d14', E(-5, -13, 2.4, 3), E(5, -13, 2.4, 3));
  g.strokeStyle = '#2a1d14';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, -8, 5, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();
  blush(g, -9, -6);
  blush(g, 9, -6);
}

function habIcon(color: string, patch: string): (g: G) => void {
  return g => {
    shape(g, color, [R(-30, -30, 60, 60, 13)], 9);
    g.strokeStyle = '#c98b4f';
    g.lineWidth = 4;
    g.beginPath();
    R(-30, -30, 60, 60, 13)(g);
    g.stroke();
    fill(g, patch, E(-10, -8, 9, 5), E(12, 12, 8, 4));
  };
}

function speaker(g: G): void {
  shape(g, '#4a90d9', [P(-32, -10, -16, -10, 2, -28, 2, 28, -16, 10, -32, 10)]);
}

Object.assign(ART, {
  meerkat,
  '🐫': camel,
  '🐧': penguin,
  '🐻‍❄️': polarbear,
  '🦦': otter,
  '🐒': monkey,

  '🐟': (g: G) => {
    shape(g, '#5aa9e6', [P(-16, 0, -40, -17, -40, 17), E(4, 0, 27, 15)]);
    fill(g, '#c4e3fb', E(6, 7, 18, 5.5));
    line(g, '#3f84c4', 2.5, 10, -9, 6, 0, 10, 9);
    eye(g, 18, -3, 3);
  },
  '🐞': (g: G) => {
    for (const x of [-16, -4, 8]) {
      line(g, INK, 3, x, -18, x - 3, -28);
      line(g, INK, 3, x, 18, x - 3, 28);
    }
    shape(g, '#2a1d14', [E(21, 0, 10, 11)], 4);
    shape(g, '#e5484d', [E(-4, 0, 24, 22)]);
    line(g, INK, 2.5, -28, 0, 20, 0);
    fill(g, '#2a1d14', E(-14, -10, 4.5, 4.5), E(-14, 10, 4.5, 4.5), E(6, -11, 4.5, 4.5), E(6, 11, 4.5, 4.5));
    fill(g, '#fff', E(25, -4, 2.2, 2.2), E(25, 4, 2.2, 2.2));
  },
  tunnel: (g: G) => {
    shape(g, '#b5793f', [R(-40, -18, 80, 42, 21)]);
    line(g, '#8b5a2b', 3, 0, -17, 0, 23);
    line(g, '#8b5a2b', 3, 20, -16, 20, 22);
    shape(g, '#4f331a', [E(-22, 3, 12, 16)], 4);
  },
  ball: (g: G) => {
    const colors = ['#f0485a', '#fff', '#4db6e6', '#fff', '#ffd23f', '#fff'];
    shape(g, '#fff', [E(0, 2, 30, 30)]);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = colors[i];
      g.beginPath();
      g.moveTo(0, 2);
      g.arc(0, 2, 30, (i * TAU) / 6 - 0.5, ((i + 1) * TAU) / 6 - 0.5);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(0, 2, 30, 0, TAU);
    g.stroke();
    fill(g, 'rgba(255,255,255,0.6)', E(-10, -12, 8, 5, -0.5));
  },
  slide: (g: G) => {
    twoTone(g, '#b5793f', 9, 4.5, () => {
      g.moveTo(-32, 36);
      g.lineTo(-26, -24);
      g.moveTo(-14, 36);
      g.lineTo(-14, -24);
    });
    for (const y of [-8, 8, 24]) line(g, INK, 3, -28, y, -14, y);
    shape(g, '#4db6e6', [P(-16, -28, -4, -28, 42, 28, 26, 34)]);
    line(g, '#bfe6ff', 3, -8, -22, 30, 26);
    shape(g, '#e5484d', [R(-34, -34, 26, 9, 3)], 4);
  },
  '🚌': (g: G) => {
    shape(g, '#ffc928', [R(-42, -24, 84, 46, 10)]);
    for (const x of [-35, -16, 3, 22]) fill(g, '#bfe6ff', R(x, -16, 14, 14, 3));
    line(g, INK, 2.5, -42, 6, 42, 6);
    shape(g, '#3a3a44', [E(-22, 24, 9, 9), E(22, 24, 9, 9)], 4);
    fill(g, '#cfd4dc', E(-22, 24, 3.5, 3.5), E(22, 24, 3.5, 3.5));
  },
  '☔': (g: G) => {
    shape(g, '#dfe6f2', [E(-16, -10, 16, 13), E(10, -14, 18, 15), E(26, -4, 12, 10), R(-30, -8, 66, 16, 8)]);
    for (const x of [-16, 2, 20]) line(g, '#4d8fe0', 5, x, 16, x - 4, 30);
  },
  book: (g: G) => {
    shape(g, '#4d8fe0', [R(-30, -34, 60, 68, 8)]);
    fill(g, '#3a6fb8', R(-30, -34, 13, 68, 6));
    fill(g, '#fff', R(-13, 26, 41, 5, 2));
    shape(g, '#ffd23f', [starPath(7, -4, 17, 8)], 3);
  },
  paw: (g: G) => shape(g, '#9b6a3c', [E(0, 14, 20, 16), E(-23, -6, 8, 10, -0.3), E(-8, -22, 8, 10, -0.1),
    E(8, -22, 8, 10, 0.1), E(23, -6, 8, 10, 0.3)]),
  sound: (g: G) => {
    speaker(g);
    g.lineCap = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 5;
    for (const r of [13, 26]) {
      g.beginPath();
      g.arc(8, 0, r, -0.85, 0.85);
      g.stroke();
    }
  },
  mute: (g: G) => {
    speaker(g);
    for (const [c, w] of [[INK, 11], ['#e5484d', 6]] as [string, number][]) {
      line(g, c, w, 14, -12, 36, 12);
      line(g, c, w, 36, -12, 14, 12);
    }
  },
  'cat:food': (g: G) => {
    shape(g, '#f2cf5b', [E(0, -10, 19, 13)], 4);
    ART.bowl(g);
  },
  'hab:grass': habIcon('#6fc24f', '#8fd96b'),
  'hab:sand': habIcon('#ecd28a', '#f6e4b0'),
  'hab:ice': habIcon('#d9f1ff', '#ffffff'),
  'hab:water': habIcon('#6ec3f0', '#a3dcf7'),
});

// ------------------------------------- smash tool, decorations, more species

function elephant(g: G): void {
  const C = '#9aa5b5', D = '#7f8a9b';
  line(g, INK, 4, -32, 0, -38, 14);
  fill(g, '#5f6875', E(-38, 16, 3, 4));
  shape(g, D, [R(-18, 14, 11, 26, 4), R(8, 14, 11, 26, 4)]);
  shape(g, C, [E(-6, 4, 28, 20), R(-28, 12, 13, 29, 5), R(-2, 12, 13, 29, 5), E(22, -12, 18, 17)]);
  twoTone(g, C, 15, 10, () => {
    g.moveTo(35, -6);
    g.quadraticCurveTo(48, 8, 41, 24);
    g.quadraticCurveTo(39, 32, 47, 31);
  });
  shape(g, '#b9c2cf', [E(9, -10, 11, 16, 0.2)], 4);
  fill(g, '#f3c1cb', E(9, -9, 6, 10, 0.2));
  shape(g, '#fffaf0', [P(29, 1, 38, 5, 30, 8)], 3);
  fill(g, '#e9edf5', E(-24, 39, 3, 2), E(-18, 39, 3, 2), E(2, 39, 3, 2), E(8, 39, 3, 2));
  eye(g, 26, -17, 2.8);
  blush(g, 23, -9);
}

function flamingo(g: G): void {
  const C = '#ff8fb1', D = '#f26a94';
  line(g, '#e8798f', 3.5, -2, 18, -2, 44);
  line(g, '#e8798f', 3.5, 6, 18, 11, 30, 4, 38);
  line(g, '#e8798f', 3.5, -8, 44, 3, 44);
  twoTone(g, C, 11, 6.5, () => {
    g.moveTo(14, 2);
    g.bezierCurveTo(32, -6, 6, -22, 20, -36);
  });
  shape(g, C, [P(-16, 2, -32, 0, -20, 14), E(0, 8, 20, 14)]);
  fill(g, D, E(-4, 8, 12, 8, 0.2));
  shape(g, C, [E(22, -38, 8, 7)], 4);
  shape(g, '#fff', [P(28, -41, 39, -35, 30, -32)], 3);
  fill(g, '#2a1d14', P(34, -38, 39, -35, 33, -33));
  fill(g, '#2a1d14', E(23, -40, 1.8, 1.8));
}

function crocodile(g: G): void {
  const C = '#6fae4e', D = '#4e8a35';
  shape(g, C, [P(-10, 2, -48, 10, -46, 18, -10, 20)]);
  shape(g, D, [R(-20, 14, 10, 13, 4), R(8, 14, 10, 13, 4)], 4);
  shape(g, D, [-22, -14, -6, 2].map(x => P(x, 2, x + 4, -7, x + 8, 2)), 3);
  shape(g, C, [E(-4, 10, 24, 12), R(10, 0, 38, 14, 6), E(14, -3, 8, 7)]);
  fill(g, '#cfe6a8', E(-2, 18, 18, 4));
  line(g, INK, 2, 20, 10, 47, 9);
  fill(g, '#fff', P(25, 10, 27, 14, 29, 10), P(33, 10, 35, 14, 37, 10), P(41, 10, 43, 13, 45, 10));
  fill(g, '#2a1d14', E(45, 3, 1.4, 1.4));
  fill(g, '#fff', E(14, -5, 4.2, 4.2));
  fill(g, '#2a1d14', E(15, -5, 2, 2.6));
}

function panda(g: G): void {
  const W = '#fdfdfd', B = '#2f2f38';
  shape(g, B, [E(-15, -34, 8, 8), E(15, -34, 8, 8)], 4);
  shape(g, B, [E(-14, 35, 10, 8), E(14, 35, 10, 8)], 4);
  shape(g, B, [E(-20, 8, 8, 14, 0.3), E(20, 8, 8, 14, -0.3)], 4);
  shape(g, W, [E(0, 14, 20, 22)]);
  shape(g, W, [E(0, -18, 21, 18)]);
  fill(g, B, E(-8, -18, 5.5, 7, 0.4), E(8, -18, 5.5, 7, -0.4));
  fill(g, '#fff', E(-7, -19, 2.2, 2.2), E(7, -19, 2.2, 2.2));
  fill(g, B, E(-7, -19, 1.1, 1.1), E(7, -19, 1.1, 1.1));
  fill(g, B, E(0, -10, 3, 2.2));
  g.strokeStyle = B;
  g.lineWidth = 1.8;
  g.beginPath();
  g.arc(0, -8, 4, 0.2 * Math.PI, 0.8 * Math.PI);
  g.stroke();
  blush(g, -13, -9);
  blush(g, 13, -9);
}

Object.assign(ART, {
  '🐘': elephant,
  '🦩': flamingo,
  '🐊': crocodile,
  '🐼': panda,

  '🍌': (g: G) => {
    shape(g, '#ffd84d', [g2 => {
      g2.moveTo(-30, -16);
      g2.quadraticCurveTo(-8, 34, 32, 10);
      g2.quadraticCurveTo(0, 14, -20, -20);
      g2.closePath();
    }]);
    fill(g, '#8b5a2b', E(-25, -18, 4, 3.5), E(31, 10, 3, 3));
    line(g, '#f0bf2a', 2.5, -18, -4, -2, 14, 18, 14);
  },
  '🦐': (g: G) => {
    line(g, INK, 2, 14, -14, 34, -26);
    line(g, INK, 2, 16, -10, 38, -16);
    shape(g, '#ff8f6b', [P(-4, 20, -18, 34, -22, 22, -30, 28, -22, 12)], 4);
    twoTone(g, '#ff8f6b', 24, 17, () => g.arc(0, 0, 16, -0.25 * Math.PI, 0.75 * Math.PI, true));
    g.strokeStyle = '#e06a48';
    g.lineWidth = 2;
    for (const a of [-0.6, -1.0, -1.4, -1.8, -2.2]) {
      g.beginPath();
      g.moveTo(9 * Math.cos(a * Math.PI + Math.PI), 9 * Math.sin(a * Math.PI + Math.PI));
      g.lineTo(23 * Math.cos(a * Math.PI + Math.PI), 23 * Math.sin(a * Math.PI + Math.PI));
      g.stroke();
    }
    fill(g, '#2a1d14', E(13, -9, 2.4, 2.4));
  },
  bamboo: (g: G) => {
    for (const x of [-17, 0, 17]) {
      shape(g, '#7cc35a', [R(x - 5.5, -36 + Math.abs(x) * 0.4, 11, 70 - Math.abs(x) * 0.4, 4)], 4);
      for (const y of [-12, 10]) line(g, '#4e8a35', 2.5, x - 5, y, x + 5, y);
    }
    shape(g, '#5fae45', [E(-28, -22, 10, 4, -0.5), E(28, -24, 10, 4, 0.5), E(10, -34, 9, 3.5, -0.4)], 3);
  },
  pool: (g: G) => {
    shape(g, '#8b6b4a', [E(0, 8, 40, 23)]);
    fill(g, '#b08a62', E(-3, 5, 29, 14));
    fill(g, '#c9a57c', E(-10, 0, 10, 4, -0.2));
    shape(g, '#b08a62', [E(22, 14, 5, 4)], 2.5);
  },
  swing: (g: G) => {
    twoTone(g, '#b5793f', 9, 4.5, () => {
      g.moveTo(-32, 40);
      g.lineTo(-22, -36);
      g.lineTo(22, -36);
      g.lineTo(32, 40);
    });
    line(g, INK, 2.5, 0, -36, 0, 2);
    for (const [c, w] of [[INK, 15], ['#3a3a44', 9]] as [string, number][]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 15, 12, 0, TAU);
      g.stroke();
    }
  },

  bench: (g: G) => {
    shape(g, '#8b5a2b', [R(-30, 16, 8, 20, 2), R(22, 16, 8, 20, 2)], 4);
    shape(g, '#c98b4f', [R(-34, -14, 68, 14, 4), R(-37, 6, 74, 12, 4)]);
    line(g, '#a06a35', 2, -30, -7, 30, -7);
    line(g, INK, 4, -26, 0, -26, 6);
    line(g, INK, 4, 26, 0, 26, 6);
  },
  flowers: (g: G) => {
    shape(g, '#8b5a2b', [R(-36, 8, 72, 26, 9)]);
    fill(g, '#6f4520', R(-30, 12, 60, 8, 4));
    const blooms: [number, string, string][] = [[-23, '#f0485a', '#ffd23f'], [-8, '#ffd23f', '#ff8a00'], [8, '#ff7eb6', '#ffd23f'], [23, '#fff', '#ffd23f']];
    for (const [x, c, mid] of blooms) {
      const y = x % 2 ? -18 : -12;
      line(g, '#5c8a3a', 4, x, 14, x, y + 6);
      shape(g, c, [E(x, y, 9, 9)], 3);
      fill(g, mid, E(x, y, 3.5, 3.5));
    }
  },
  pine: (g: G) => {
    shape(g, '#9b6a3c', [R(-5, 22, 10, 20, 3)]);
    shape(g, '#3f9a57', [P(-30, 26, 0, -8, 30, 26), P(-24, 6, 0, -26, 24, 6), P(-17, -14, 0, -44, 17, -14)]);
    fill(g, '#62bd78', P(-8, -22, 0, -36, 3, -22), P(-12, -2, -2, -18, 2, -2), P(-16, 18, -4, 2, 0, 18));
  },
  lamp: (g: G) => {
    fill(g, 'rgba(255,236,140,0.4)', E(0, -24, 26, 26));
    shape(g, '#5a6270', [R(-4, -12, 8, 54, 3), R(-13, 36, 26, 8, 3)]);
    shape(g, '#ffe27a', [E(0, -24, 13, 15)]);
    fill(g, '#fff7c2', E(-4, -29, 4, 5));
    shape(g, '#5a6270', [R(-13, -44, 26, 8, 3)], 4);
  },
  flag: (g: G) => {
    shape(g, '#8f95a1', [R(-28, 36, 18, 8, 3)], 4);
    shape(g, '#c3c9d3', [R(-22, -44, 6, 84, 3)]);
    shape(g, '#f0485a', [P(-16, -42, 32, -32, -16, -14)]);
    shape(g, '#ffd23f', [starPath(-4, -30, 7, 3.2)], 2);
  },
  fountain: (g: G) => {
    twoTone(g, '#8fd4f7', 7, 3.5, () => {
      g.moveTo(-2, -12);
      g.quadraticCurveTo(-18, -40, -26, -4);
      g.moveTo(2, -12);
      g.quadraticCurveTo(18, -40, 26, -4);
      g.moveTo(0, -12);
      g.lineTo(0, -40);
    });
    shape(g, '#aab7c8', [E(0, 26, 40, 15)]);
    fill(g, '#6ec3f0', E(0, 23, 33, 9.5));
    fill(g, '#a9def8', E(-10, 21, 10, 3));
    shape(g, '#aab7c8', [R(-6, -6, 12, 30, 3), E(0, -8, 19, 6.5)]);
    fill(g, '#6ec3f0', E(0, -9, 14, 3.5));
  },

  smash: (g: G) => {
    for (let i = 0; i < 5; i++) shape(g, '#8f95a1', [E(-26 + i * 6.5, -44 + i * 8, 4, 4)], 3);
    shape(g, '#3a3a44', [E(8, 10, 27, 27)]);
    fill(g, '#6b6b78', E(-3, -2, 9, 6, -0.6));
    fill(g, '#55555f', E(18, 22, 5, 3.5, -0.6));
  },
  boom: (g: G) => {
    const spiky = (outer: number, inner: number): PathFn => g2 => {
      for (let i = 0; i < 18; i++) {
        const a = (i * TAU) / 18, r = i % 2 ? inner : outer * (i % 4 ? 1 : 0.85);
        if (i) g2.lineTo(r * Math.cos(a), r * Math.sin(a));
        else g2.moveTo(r * Math.cos(a), r * Math.sin(a));
      }
      g2.closePath();
    };
    shape(g, '#ffd23f', [spiky(46, 26)], 5);
    fill(g, '#ff8a00', spiky(30, 16));
    fill(g, '#fff', spiky(14, 7));
  },
});

// ------------------------------------------------------------ naming

Object.assign(ART, {
  pencil: (g: G) => {
    g.rotate(Math.PI / 4);
    shape(g, '#ffd23f', [R(-8, -34, 16, 52, 2)]);
    shape(g, '#ff8fa3', [R(-8, -42, 16, 12, 4)], 4);
    shape(g, '#f3d9ae', [P(-8, 18, 8, 18, 0, 36)], 4);
    fill(g, INK, P(-3, 29, 3, 29, 0, 36));
    line(g, '#e0a800', 2, 0, -28, 0, 16);
  },
  dice: (g: G) => {
    shape(g, '#fff', [R(-32, -32, 64, 64, 14)], 6);
    fill(g, '#e5484d', E(-16, -16, 6, 6), E(16, 16, 6, 6), E(0, 0, 6, 6), E(16, -16, 6, 6), E(-16, 16, 6, 6));
  },
});

// The zookeeper who scoops poop.
Object.assign(ART, {
  keeper: (g: G) => {
    line(g, INK, 6, 24, -30, 24, 34);
    line(g, '#b5793f', 3, 24, -30, 24, 34);
    shape(g, '#f2cf5b', [P(15, 30, 33, 30, 36, 44, 12, 44)], 4);
    person(g, { skin: '#c98d5e', hair: '#2b2017', shirt: '#3f9a57', style: 'cap', pants: '#6b5b4b' });
  },
});

// Zoom buttons: a magnifying glass with a plus or a minus.
function magnifier(g: G, plus: boolean): void {
  line(g, INK, 12, 12, 12, 32, 32);
  line(g, '#b5793f', 6, 12, 12, 32, 32);
  shape(g, '#d8efff', [E(-8, -8, 25, 25)], 7);
  line(g, INK, 6.5, -20, -8, 4, -8);
  if (plus) line(g, INK, 6.5, -8, -20, -8, 4);
}

Object.assign(ART, {
  zoomIn: (g: G) => magnifier(g, true),
  zoomOut: (g: G) => magnifier(g, false),
});

// ------------------------------------------------------------ reptiles

function tortoise(g: G): void {
  const Sk = '#9cbd63', Sh = '#a47a3f';
  shape(g, Sk, [P(-30, 12, -42, 19, -30, 22)], 4);
  shape(g, '#86a653', [R(-22, 16, 11, 18, 5), R(10, 16, 11, 18, 5)], 4);
  shape(g, Sk, [R(16, 0, 18, 10, 5), E(32, 2, 11, 9)], 4);
  const dome: PathFn = g2 => {
    g2.moveTo(-34, 18);
    g2.quadraticCurveTo(-32, -26, 0, -26);
    g2.quadraticCurveTo(32, -26, 34, 18);
    g2.closePath();
  };
  shape(g, Sh, [dome]);
  clip(g, [dome], () => {
    shape(g, '#c9a05a', [E(0, -6, 11, 9), E(-19, 4, 8, 8), E(19, 4, 8, 8), E(-10, -20, 7, 5), E(10, -20, 7, 5)], 2.5);
    fill(g, '#7a5a2c', R(-36, 12, 72, 8, 0));
  });
  eye(g, 35, 0, 2.4);
  g.strokeStyle = INK;
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(37, 5, 3, 0.2 * Math.PI, 0.8 * Math.PI);
  g.stroke();
  blush(g, 30, 7);
}

function chameleon(g: G): void {
  const C = '#7ccf5a', D = '#5fae45';
  line(g, INK, 9, -42, 30, 42, 30);
  line(g, '#9b6a3c', 5, -42, 30, 42, 30);
  twoTone(g, C, 12, 7, () => {
    g.moveTo(-22, 6);
    g.arc(-32, 10, 10, -0.2 * Math.PI, 1.5 * Math.PI);
  });
  shape(g, D, [R(-14, 12, 7, 16, 3), R(8, 12, 7, 16, 3)], 4);
  const body = E(-2, 4, 24, 14);
  shape(g, C, [body, P(13, -10, 25, -26, 32, -8), E(22, -2, 13, 11)]);
  clip(g, [body], () => {
    for (const x of [-16, -6, 4]) line(g, '#f2cf5b', 4, x, -12, x + 3, 18);
  });
  shape(g, '#b5e89a', [E(24, -5, 6.5, 6.5)], 3);
  fill(g, '#2a1d14', E(25, -5, 2.4, 2.4));
  line(g, INK, 1.8, 27, 4, 34, 2);
}

function snake(g: G): void {
  const C = '#6fbf4e';
  twoTone(g, C, 19, 13, () => {
    g.moveTo(-34, 28);
    g.bezierCurveTo(-10, 40, 30, 36, 30, 22);
    g.bezierCurveTo(30, 6, -26, 14, -24, -2);
    g.bezierCurveTo(-22, -16, 6, -12, 14, -22);
  });
  fill(g, '#f2cf5b', E(-12, 33, 4, 3), E(16, 31, 4, 3), E(28, 18, 3, 4), E(6, 9, 4, 3), E(-18, 5, 3, 4), E(-8, -11, 4, 3));
  line(g, '#e5484d', 2.5, 28, -31, 38, -36);
  line(g, '#e5484d', 2.5, 38, -36, 43, -41);
  line(g, '#e5484d', 2.5, 38, -36, 44, -34);
  shape(g, C, [E(20, -27, 12, 9, -0.5)], 4);
  eye(g, 22, -30, 2.6);
  blush(g, 16, -23);
}

function komodo(g: G): void {
  const C = '#8a8068', D = '#6f664f';
  shape(g, C, [P(-12, 4, -50, 14, -48, 21, -12, 21)]);
  shape(g, D, [R(-20, 14, 10, 14, 4), R(8, 14, 10, 14, 4)], 4);
  line(g, '#ff8fa3', 2.5, 38, 7, 47, 9);
  line(g, '#ff8fa3', 2.5, 47, 9, 51, 6);
  line(g, '#ff8fa3', 2.5, 47, 9, 51, 12);
  shape(g, C, [E(-4, 10, 24, 11), P(12, 2, 22, -2, 24, 14, 12, 18), E(27, 5, 14, 9)]);
  fill(g, D, E(-14, 6, 3, 2), E(-4, 4, 3, 2), E(6, 6, 3, 2), E(-9, 13, 3, 2), E(2, 13, 3, 2));
  fill(g, '#c9c0a4', E(-2, 18, 16, 3.5));
  fill(g, '#2a1d14', E(38, 2, 1.3, 1.3));
  eye(g, 28, 1, 2.4);
  line(g, INK, 1.8, 30, 9, 40, 8);
}

Object.assign(ART, {
  '🐢': tortoise,
  '🦎': chameleon,
  '🐍': snake,
  komodo,
  '🥚': (g: G) => {
    shape(g, '#fffaf0', [g2 => {
      g2.moveTo(0, -30);
      g2.bezierCurveTo(22, -30, 26, 30, 0, 30);
      g2.bezierCurveTo(-26, 30, -22, -30, 0, -30);
      g2.closePath();
    }]);
    fill(g, '#e9dcc0', E(-8, 6, 3, 2.5), E(7, 14, 2.5, 2), E(8, -8, 2.5, 2), E(-4, -14, 2, 2));
    fill(g, 'rgba(255,255,255,0.9)', E(-8, -14, 5, 8, 0.3));
  },
  log: (g: G) => {
    shape(g, '#a8703a', [R(-38, -8, 76, 28, 14)]);
    line(g, '#8b5a2b', 2.5, -12, -2, 20, -2);
    line(g, '#8b5a2b', 2.5, -4, 8, 28, 8);
    shape(g, '#d9a164', [E(-29, 6, 8, 13)], 4);
    g.strokeStyle = '#a8703a';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(-29, 6, 4, 7, 0, 0, TAU);
    g.stroke();
    shape(g, '#7ccf5a', [E(18, -14, 8, 4, -0.5)], 3);
  },
});

// ------------------------------------------------ stores and activities

/** A market stall with a striped awning and something for sale on the counter. */
function stall(g: G, stripe: string, cloth: string, item: string): void {
  shape(g, '#f6e1b5', [R(-34, -14, 68, 54, 5)]);
  fill(g, '#d9a066', R(-34, 12, 68, 28, 5));
  line(g, INK, 2.5, -34, 12, 34, 12);
  const awning = P(-44, -10, -34, -38, 34, -38, 44, -10);
  shape(g, cloth, [awning]);
  clip(g, [awning], () => {
    for (let i = 0; i < 4; i++) fill(g, stripe, P(-44 + i * 24, -8, -36 + i * 20, -40, -26 + i * 20, -40, -32 + i * 24, -8));
  });
  g.save();
  g.translate(0, 4);
  g.scale(0.44, 0.44);
  ART[item](g);
  g.restore();
}

Object.assign(ART, {
  cone: (g: G) => {
    shape(g, '#e0a85c', [P(-16, -4, 16, -4, 0, 40)]);
    line(g, '#b9823d', 2, -9, 4, 6, 20);
    line(g, '#b9823d', 2, 9, 4, -6, 20);
    shape(g, '#ff9ec4', [E(-8, -12, 13, 12), E(10, -14, 13, 12), E(0, -26, 13, 12)]);
    fill(g, 'rgba(255,255,255,0.6)', E(-4, -32, 5, 3, -0.5));
    shape(g, '#e5484d', [E(2, -40, 4.5, 4.5)], 3);
  },
  popcorn: (g: G) => {
    shape(g, '#fff3b0', [E(-14, -18, 11, 10), E(0, -24, 12, 11), E(14, -18, 11, 10), E(-6, -12, 10, 9), E(8, -12, 10, 9)], 4);
    const box = P(-22, -10, 22, -10, 16, 38, -16, 38);
    shape(g, '#fff', [box]);
    clip(g, [box], () => {
      for (const x of [-22, -6, 10]) fill(g, '#e5484d', P(x, -12, x + 8, -12, x + 7, 40, x + 1, 40));
    });
  },
  balloon: (g: G) => {
    line(g, INK, 2, -12, 4, -4, 40);
    line(g, INK, 2, 14, 0, -4, 40);
    shape(g, '#4db6e6', [E(14, -18, 15, 19)]);
    shape(g, '#f0485a', [E(-12, -14, 15, 19)]);
    fill(g, 'rgba(255,255,255,0.55)', E(-18, -22, 4, 6, 0.4), E(8, -26, 4, 6, 0.4));
  },
  yay: (g: G) => {
    face(g, '#ffd23f');
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (const x of [-14, 14]) {
      g.beginPath();
      g.arc(x, -6, 7, 1.1 * Math.PI, 1.9 * Math.PI);
      g.stroke();
    }
    g.fillStyle = '#7a2e1d';
    g.beginPath();
    g.arc(0, 6, 17, 0, Math.PI);
    g.closePath();
    g.fill();
    blush(g, -22, 6);
    blush(g, 22, 6);
  },

  icecream: (g: G) => stall(g, '#ff9ec4', '#fff', 'cone'),
  snack: (g: G) => stall(g, '#ffc928', '#e5484d', 'popcorn'),
  gift: (g: G) => stall(g, '#b48ae0', '#fff', 'balloon'),

  playground: (g: G) => {
    shape(g, '#4db6e6', [P(4, -14, 16, -14, 44, 34, 30, 38)]);
    line(g, '#bfe6ff', 3, 12, -8, 36, 30);
    twoTone(g, '#e5484d', 9, 4.5, () => {
      g.moveTo(-34, 40);
      g.lineTo(-34, -16);
      g.moveTo(6, 40);
      g.lineTo(6, -16);
    });
    shape(g, '#b5793f', [R(-38, -18, 48, 9, 3)], 4);
    for (const y of [-2, 12, 26]) line(g, INK, 3.5, -34, y, -18, y);
    line(g, INK, 3.5, -18, -10, -18, 40);
    shape(g, '#ffd23f', [P(-42, -18, -14, -44, 14, -18)]);
    shape(g, '#f0485a', [P(-14, -44, -14, -54, -2, -49)], 3);
  },
  facepaint: (g: G) => {
    shape(g, '#8b5a2b', [R(-28, 16, 7, 24, 2), R(21, 16, 7, 24, 2)], 4);
    shape(g, '#7ccf7a', [R(-36, 4, 72, 14, 4)]);
    shape(g, '#d9a164', [E(-6, -14, 26, 17)]);
    fill(g, '#f6e6c8', E(-18, -8, 5, 4));
    fill(g, '#f0485a', E(-12, -22, 5, 5));
    fill(g, '#ffd23f', E(0, -24, 5, 5));
    fill(g, '#4db6e6', E(11, -18, 5, 5));
    fill(g, '#7ccf5a', E(10, -7, 5, 5));
    line(g, INK, 6, 22, -34, 36, -6);
    line(g, '#b5793f', 3, 22, -34, 36, -6);
    shape(g, '#ff7eb6', [E(20, -38, 4, 7, -0.45)], 3);
  },
  carousel: (g: G) => {
    shape(g, '#b48ae0', [R(-40, 30, 80, 12, 5)]);
    shape(g, '#c3c9d3', [R(-3, -20, 6, 52, 2)], 4);
    for (const [x, c] of [[-24, '#ff9ec4'], [24, '#8fd4f7']] as [number, string][]) {
      line(g, INK, 3, x, -20, x, 30);
      shape(g, c, [E(x, 12, 12, 8), E(x + 9, 2, 6, 6), R(x - 9, 16, 5, 10, 2), R(x + 4, 16, 5, 10, 2)], 3.5);
      fill(g, '#2a1d14', E(x + 11, 1, 1.4, 1.4));
    }
    const roof = P(-46, -18, 0, -46, 46, -18);
    shape(g, '#fff', [roof]);
    clip(g, [roof], () => {
      for (const x of [-46, -14, 18]) fill(g, '#f0485a', P(x, -18, 0, -46, x + 16, -18));
    });
    shape(g, '#ffd23f', [E(0, -48, 5, 5)], 3);
    for (const x of [-36, -18, 0, 18, 36]) fill(g, '#ffd23f', E(x, -15, 3.5, 3.5));
  },
  bouncy: (g: G) => {
    shape(g, '#ffd23f', [R(-38, -22, 18, 40, 7), R(20, -22, 18, 40, 7)]);
    shape(g, '#f0485a', [P(-42, -20, -29, -46, -16, -20), P(16, -20, 29, -46, 42, -20)]);
    shape(g, '#4db6e6', [R(-44, 12, 88, 28, 12)]);
    shape(g, '#7ccf7a', [R(-22, -12, 44, 30, 10)]);
    clip(g, [R(-22, -12, 44, 30, 10)], () => fill(g, '#3f7a3f', R(-11, 0, 22, 30, 11)));
    fill(g, 'rgba(255,255,255,0.45)', E(-22, 20, 14, 4), E(22, 22, 10, 3));
  },
});

// Journal page arrows.
Object.assign(ART, {
  next: (g: G) => shape(g, '#ff9f1c', [P(-16, -28, 22, 0, -16, 28)]),
  prev: (g: G) => shape(g, '#ff9f1c', [P(16, -28, -22, 0, 16, 28)]),
});

// The zookeeper who fills food bowls.
Object.assign(ART, {
  feeder: (g: G) => {
    shape(g, '#c3c9d3', [P(13, 22, 35, 22, 32, 42, 16, 42)], 4);
    shape(g, '#f2cf5b', [E(24, 21, 10, 5)], 3);
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(24, 22, 11, Math.PI, 0);
    g.stroke();
    person(g, { skin: '#f2c79b', hair: '#7a4a22', shirt: '#ff9f1c', style: 'long', pants: '#6b5b4b' });
  },
});

// New land, for the "next unlock" marker.
Object.assign(ART, {
  land: (g: G) => {
    shape(g, '#b8de90', [R(-34, -26, 68, 52, 10)], 6);
    fill(g, '#c4e69d', R(-34, -26, 34, 26, 0), R(0, 0, 34, 26, 0));
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.beginPath();
    R(-34, -26, 68, 52, 10)(g);
    g.stroke();
    line(g, INK, 9, 0, -12, 0, 12);
    line(g, INK, 9, -12, 0, 12, 0);
    line(g, '#fff', 4.5, 0, -12, 0, 12);
    line(g, '#fff', 4.5, -12, 0, 12, 0);
  },
});

// ------------------------------------------------------------ families

Object.assign(ART, {
  nest: (g: G) => {
    shape(g, '#a8703a', [E(0, 10, 36, 18)]);
    fill(g, '#6f4520', E(0, 6, 26, 10));
    for (const [x1, y1, x2, y2] of [[-30, 8, -12, 20], [-8, 22, 14, 24], [30, 8, 14, 20], [-22, 18, -2, 14]]) line(g, '#d9a164', 2.5, x1, y1, x2, y2);
  },
  bottle: (g: G) => {
    g.rotate(0.5);
    shape(g, '#f6c9a0', [R(-6, -40, 12, 12, 5)], 4);
    shape(g, '#ff9ec4', [R(-11, -30, 22, 9, 3)], 4);
    shape(g, '#fff', [R(-14, -22, 28, 56, 10)]);
    fill(g, '#fdf1c7', R(-11, -2, 22, 33, 8));
    for (const y of [-10, 2, 14]) line(g, '#9aa0aa', 2, -13, y, -5, y);
  },
  aww: (g: G) => {
    face(g, '#ffd23f');
    for (const x of [-14, 14]) {
      g.save();
      g.translate(x, -8);
      g.scale(0.26, 0.26);
      shape(g, '#f0485a', [heartPath()], 10);
      g.restore();
    }
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, 6, 14, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
    blush(g, -22, 8);
    blush(g, 22, 8);
  },
  dove: (g: G) => {
    shape(g, '#fff', [P(-34, 10, -46, 2, -44, 16)], 4);
    shape(g, '#fff', [E(-4, 6, 30, 14), E(26, -4, 12, 11)]);
    shape(g, '#e9edf5', [g2 => {
      g2.moveTo(-14, 2);
      g2.quadraticCurveTo(-26, -40, 14, -34);
      g2.quadraticCurveTo(0, -20, 8, 2);
      g2.closePath();
    }]);
    shape(g, '#ff9f1c', [P(36, -5, 46, -1, 36, 2)], 3);
    fill(g, '#2a1d14', E(29, -7, 2.2, 2.2));
    twoTone(g, '#7ccf5a', 5, 2.5, () => {
      g.moveTo(44, 0);
      g.quadraticCurveTo(54, 6, 50, 18);
    });
  },
  gem: (g: G) => {
    shape(g, '#ffd23f', [P(-26, -10, -12, -28, 12, -28, 26, -10, 0, 30)]);
    fill(g, '#fff0a8', P(-12, -28, 12, -28, 0, -10));
    fill(g, '#f2a900', P(-26, -10, 0, -10, 0, 30));
    line(g, INK, 2, -26, -10, 26, -10);
  },
});

// Care: water, washing, weather gear, and the zookeeper who washes animals.
Object.assign(ART, {
  trough: (g: G) => {
    shape(g, '#b5793f', [R(-26, 14, 9, 14, 3), R(17, 14, 9, 14, 3)], 4);
    shape(g, '#c98b4f', [P(-36, -10, 36, -10, 30, 18, -30, 18)]);
    shape(g, '#7fd0f5', [E(0, -10, 34, 9)], 4);
    fill(g, 'rgba(255,255,255,0.7)', E(-12, -12, 9, 2.5));
  },
  troughDry: (g: G) => {
    shape(g, '#b5793f', [R(-26, 14, 9, 14, 3), R(17, 14, 9, 14, 3)], 4);
    shape(g, '#c98b4f', [P(-36, -10, 36, -10, 30, 18, -30, 18)]);
    shape(g, '#8a5a2e', [E(0, -10, 34, 9)], 4);
  },
  '💧': (g: G) => {
    shape(g, '#4db6e6', [P(0, -36, 22, 2, 18, 22, 0, 32, -18, 22, -22, 2)]);
    fill(g, 'rgba(255,255,255,0.75)', E(-8, 8, 5, 9, 0.4));
  },
  mud: (g: G) => {
    fill(g, '#7a4f2a', E(-18, 6, 13, 9, 0.3), E(12, -10, 11, 8, -0.4), E(16, 18, 9, 6), E(-6, -20, 7, 5), E(-30, -12, 5, 4), E(30, 4, 4, 3));
    fill(g, '#9a6a3c', E(-21, 3, 5, 3, 0.3), E(9, -12, 4, 2.5, -0.4));
  },
  bubbles: (g: G) => {
    for (const [x, y, r] of [[-16, 8, 17], [14, -10, 14], [18, 18, 10], [-10, -22, 9]]) {
      shape(g, '#eaf8ff', [E(x, y, r, r)], 3);
      fill(g, '#fff', E(x - r * 0.35, y - r * 0.35, r * 0.28, r * 0.2, -0.6));
    }
  },
  sponge: (g: G) => {
    shape(g, '#ffd23f', [R(-28, -14, 56, 34, 10)]);
    fill(g, '#e8b21f', E(-12, -2, 5, 4), E(8, 6, 6, 4.5), E(14, -6, 3.5, 3), E(-4, 10, 3, 2.5));
    shape(g, '#eaf8ff', [E(-22, -20, 10, 10), E(-6, -26, 8, 8), E(20, -22, 9, 9)], 3);
  },
  cover: (g: G) => {
    line(g, INK, 8, 0, -8, 0, 40);
    line(g, '#b5793f', 4, 0, -8, 0, 40);
    shape(g, '#f0485a', [P(-44, 2, -36, -22, -14, -38, 14, -38, 36, -22, 44, 2)]);
    fill(g, '#fff', P(-15, 0, -10, -35, 0, -37, 0, 0), P(15, 0, 28, -26, 38, -16, 42, 0));
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.beginPath();
    P(-44, 2, -36, -22, -14, -38, 14, -38, 36, -22, 44, 2)(g);
    g.closePath();
    g.stroke();
  },
  sprinkler: (g: G) => {
    g.lineCap = 'round';
    for (const [x, y, c] of [[-30, -8, -22], [-14, -30, -10], [14, -30, 10], [30, -8, 22]]) {
      g.strokeStyle = '#4db6e6';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(0, 8);
      g.quadraticCurveTo(c, -34, x, y);
      g.stroke();
    }
    shape(g, '#8d99ab', [R(-6, 4, 12, 26, 4)], 4);
    shape(g, '#5f6b7d', [R(-18, 26, 36, 10, 4)], 4);
    shape(g, '#f0485a', [E(0, 4, 9, 7)], 4);
  },
  sun: (g: G) => {
    g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      line(g, INK, 10, Math.cos(a) * 28, Math.sin(a) * 28, Math.cos(a) * 40, Math.sin(a) * 40);
      line(g, '#ffb000', 5, Math.cos(a) * 28, Math.sin(a) * 28, Math.cos(a) * 40, Math.sin(a) * 40);
    }
    shape(g, '#ffd23f', [E(0, 0, 22, 22)]);
    fill(g, 'rgba(255,255,255,0.5)', E(-7, -8, 7, 4, -0.5));
  },
  crowd: (g: G) => {
    // Three heads squeezed together: too many animals.
    shape(g, '#c9b28f', [E(-22, 4, 15, 15)], 4);
    shape(g, '#c9b28f', [E(22, 4, 15, 15)], 4);
    shape(g, '#e0cba8', [E(0, 10, 17, 17)], 4);
    fill(g, INK, E(-6, 8, 2.5, 3), E(6, 8, 2.5, 3));
    line(g, '#e5484d', 6, -34, -30, -18, -22);
    line(g, '#e5484d', 6, 34, -30, 18, -22);
    line(g, '#e5484d', 6, 0, -38, 0, -22);
  },
  groomer: (g: G) => {
    shape(g, '#ffd23f', [R(14, 24, 20, 14, 5)], 4);
    shape(g, '#eaf8ff', [E(17, 18, 6, 6), E(28, 16, 7, 7)], 3);
    person(g, { skin: '#8d5a3b', hair: '#2b2017', shirt: '#2bb3a3', style: 'long', pants: '#6b5b4b' });
  },
});

// The zoos menu: a floppy disk, for saving, loading, and starting over.
Object.assign(ART, {
  menu: (g: G) => {
    shape(g, '#4d8fe0', [P(-32, -32, 20, -32, 32, -20, 32, 32, -32, 32)]);
    shape(g, '#e9eef5', [R(-18, -32, 30, 22, 2)], 4);
    fill(g, '#3a4a63', R(-2, -28, 8, 14, 1.5));
    shape(g, '#fff', [R(-22, 2, 44, 30, 3)], 4);
    line(g, '#9aa8bb', 3, -14, 12, 14, 12);
    line(g, '#9aa8bb', 3, -14, 21, 14, 21);
  },
});

// ------------------------------------------------- twelve more animals

/** A small smile under a nose, for animals seen from the front. */
function smile(g: G, x: number, y: number, r = 4): void {
  g.strokeStyle = '#2a1d14';
  g.lineWidth = 1.8;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(x, y, r, 0.2 * Math.PI, 0.8 * Math.PI);
  g.stroke();
}

function tiger(g: G): void {
  const O = '#f59a3c', D = '#3a2a20', W = '#fff4e0';
  twoTone(g, O, 8, 4, () => {
    g.moveTo(-28, 6);
    g.quadraticCurveTo(-48, 4, -42, -16);
  });
  line(g, D, 4, -45, -6, -40, -4);
  line(g, D, 4, -44, -14, -40, -16);
  shape(g, '#dd8430', [R(-16, 16, 9, 22, 4), R(10, 16, 9, 22, 4)]);
  shape(g, O, [E(10, -24, 6, 6), E(34, -24, 6, 6)], 4);
  fill(g, '#f7b6c2', E(10, -24, 2.8, 2.8), E(34, -24, 2.8, 2.8));
  const body = E(-6, 10, 26, 16), l1 = R(-26, 16, 11, 23, 5), l2 = R(0, 16, 11, 23, 5), head = E(22, -10, 17, 15);
  shape(g, O, [body, l1, l2, head]);
  clip(g, [body, l1, l2], () => {
    for (const x of [-24, -14, -4, 6]) line(g, D, 4, x, -8, x - 4, 8);
    for (const x of [-26, 0]) for (const y of [26, 33]) line(g, D, 3, x, y, x + 6, y);
  });
  clip(g, [head], () => {
    line(g, D, 3.5, 16, -26, 18, -19);
    line(g, D, 3.5, 23, -27, 23, -20);
    line(g, D, 3.5, 30, -26, 28, -19);
    line(g, D, 3, 5, -10, 10, -9);
    line(g, D, 3, 39, -10, 34, -9);
  });
  fill(g, W, E(22, -3, 10, 7));
  fill(g, '#e8748a', P(18.5, -8, 25.5, -8, 22, -4));
  smile(g, 19.4, -3, 2.8);
  smile(g, 24.6, -3, 2.8);
  eye(g, 15, -14, 2.8);
  eye(g, 29, -14, 2.8);
  blush(g, 10, -5);
}

function hippo(g: G): void {
  const H = '#a391b0', D = '#8a7898', L = '#c6b6d0';
  shape(g, D, [R(-18, 18, 11, 18, 5), R(8, 18, 11, 18, 5)]);
  shape(g, H, [E(8, -22, 4.5, 5.5), E(22, -24, 4.5, 5.5)], 4);
  fill(g, '#f7b6c2', E(8, -22, 2, 2.8), E(22, -24, 2, 2.8));
  shape(g, H, [E(-8, 8, 30, 19), R(-30, 18, 13, 20, 6), R(-2, 18, 13, 20, 6), E(18, -8, 17, 15), E(32, 2, 16, 12)]);
  fill(g, L, E(33, 4, 12, 8));
  fill(g, '#5e4f6b', E(29, -3, 2, 2.6), E(38, -3, 2, 2.6));
  fill(g, '#fff', R(26, 9, 4, 5, 1), R(36, 9, 4, 5, 1));
  eye(g, 15, -13, 2.8);
  blush(g, 9, -4);
}

function rhino(g: G): void {
  const Gy = '#a3a7ae', D = '#878c95', C = '#f3e6c8';
  line(g, INK, 4, -32, 0, -40, 8);
  shape(g, D, [R(-17, 16, 10, 22, 5), R(9, 16, 10, 22, 5)]);
  shape(g, Gy, [E(10, -24, 4.5, 7, -0.3)], 4);
  shape(g, C, [P(33, -10, 42, -30, 39, -6)], 4);
  shape(g, C, [P(26, -14, 30, -24, 31, -12)], 3.5);
  shape(g, Gy, [E(-6, 8, 29, 18), R(-28, 16, 12, 23, 6), R(0, 16, 12, 23, 6), E(22, -6, 19, 14)]);
  line(g, D, 2.5, -8, -8, -10, 20);
  fill(g, '#5f646d', E(38, -3, 1.6, 2.2));
  eye(g, 20, -10, 2.8);
  smile(g, 33, 2, 3.5);
  blush(g, 14, -1);
}

function kangaroo(g: G): void {
  const T = '#c98b5a', L = '#f1d6b4', D = '#a9713f';
  shape(g, T, [P(-14, 22, -44, 34, -46, 40, -10, 34)]);
  shape(g, D, [E(6, 38, 16, 5)], 4);
  shape(g, T, [E(6, -34, 4.5, 11, -0.25), E(18, -35, 4.5, 11, 0.2)], 4);
  fill(g, '#f7b6c2', E(6, -34, 2, 7, -0.25), E(18, -35, 2, 7, 0.2));
  shape(g, T, [E(-4, 12, 18, 24, 0.3), E(-2, 28, 12, 10), E(12, -14, 13, 12), E(24, -10, 8, 6)]);
  fill(g, L, E(0, 14, 10, 16, 0.3));
  shape(g, D, [E(12, 6, 4, 9, -0.8)], 4);
  line(g, '#8a5a30', 2.5, -5, 16, 5, 16);
  fill(g, '#2a1d14', E(30, -11, 2.4, 2));
  eye(g, 15, -17, 2.8);
  blush(g, 10, -9);
}

function koala(g: G): void {
  const Gy = '#a7adb7', L = '#e9ecf1', D = '#878e9a';
  shape(g, Gy, [E(-22, -24, 13, 13), E(22, -24, 13, 13)]);
  fill(g, L, E(-22, -24, 7.5, 7.5), E(22, -24, 7.5, 7.5));
  shape(g, D, [E(-13, 36, 9, 6), E(13, 36, 9, 6)], 4);
  shape(g, Gy, [E(-19, 12, 7, 13, 0.3), E(19, 12, 7, 13, -0.3), E(0, 16, 19, 21)]);
  fill(g, L, E(0, 20, 11, 13));
  shape(g, Gy, [E(0, -16, 22, 19)]);
  shape(g, '#2f2f38', [E(0, -10, 6, 8.5)], 3);
  fill(g, 'rgba(255,255,255,0.45)', E(-1.5, -14, 2, 2.5));
  eye(g, -10, -18, 3);
  eye(g, 10, -18, 3);
  blush(g, -15, -8);
  blush(g, 15, -8);
}

function sloth(g: G): void {
  const B = '#a88a6a', F = '#f1e0c2', D = '#6e5540';
  // Long arms up, as if hanging from a branch.
  shape(g, '#8a6b3f', [R(-44, -44, 88, 9, 4)], 4);
  shape(g, B, [E(-24, -16, 7, 24, 0.25), E(24, -16, 7, 24, -0.25)]);
  for (const x of [-32, -28, -24]) line(g, '#fff8e8', 3, x, -42, x + 1, -34);
  for (const x of [24, 28, 32]) line(g, '#fff8e8', 3, x, -42, x - 1, -34);
  shape(g, B, [E(-10, 36, 8, 6), E(10, 36, 8, 6)], 4);
  shape(g, B, [E(0, 18, 18, 21)]);
  shape(g, B, [E(0, -8, 19, 16)]);
  fill(g, F, E(0, -6, 15, 12));
  fill(g, D, E(-8, -8, 6.5, 4, 0.5), E(8, -8, 6.5, 4, -0.5));
  fill(g, '#2a1d14', E(-7, -8, 2.2, 2.4), E(7, -8, 2.2, 2.4));
  fill(g, '#fff', E(-6.3, -9, 0.8, 0.8), E(7.7, -9, 0.8, 0.8));
  fill(g, '#3a2a20', E(0, -3, 3, 2.2));
  smile(g, 0, -1, 5);
}

function gorilla(g: G): void {
  const D = '#3b3d46', Gy = '#6f7280', L = '#8d909e';
  shape(g, D, [E(-14, 37, 10, 6), E(14, 37, 10, 6)], 4);
  shape(g, D, [E(-24, 12, 9, 22, 0.15), E(24, 12, 9, 22, -0.15), E(0, 14, 22, 23)]);
  fill(g, Gy, E(0, 16, 13, 14));
  shape(g, Gy, [E(-24, 32, 8, 6), E(24, 32, 8, 6)], 4);
  shape(g, D, [E(0, -26, 14, 10), E(0, -16, 18, 16)]);
  shape(g, Gy, [E(-17, -16, 4, 5), E(17, -16, 4, 5)], 3);
  fill(g, Gy, E(0, -13, 13, 12));
  fill(g, L, E(0, -6, 9, 6.5));
  line(g, D, 4, -9, -19, 9, -19);
  fill(g, '#2a1d14', E(-5.5, -15, 2.2, 2.6), E(5.5, -15, 2.2, 2.6));
  fill(g, '#fff', E(-4.8, -16, 0.8, 0.8), E(6.2, -16, 0.8, 0.8));
  fill(g, '#2a1d14', E(-2.2, -8, 1.4, 1.8), E(2.2, -8, 1.4, 1.8));
  smile(g, 0, -6, 4.5);
}

function parrot(g: G): void {
  const Rd = '#e5484d', Bl = '#3b82f6', Y = '#ffd23f';
  shape(g, Bl, [P(-6, 26, 0, 46, 6, 26)], 4);
  shape(g, Rd, [P(-12, 26, -9, 42, -2, 26), P(2, 26, 9, 42, 12, 26)], 4);
  shape(g, '#8d99ab', [E(-7, 34, 6, 3.5), E(7, 34, 6, 3.5)], 3);
  const wingL = E(-19, 8, 8, 18, 0.25), wingR = E(19, 8, 8, 18, -0.25);
  shape(g, Rd, [E(0, 8, 19, 25), E(0, -22, 16, 15)]);
  shape(g, Y, [wingL, wingR]);
  clip(g, [wingL, wingR], () => fill(g, Bl, R(-30, 10, 60, 20, 0)));
  fill(g, '#fff', E(-6, -23, 6.5, 6), E(6, -23, 6.5, 6));
  shape(g, '#f3e6c8', [P(-5, -18, 5, -18, 3, -8, 0, -5, -3, -8)], 3.5);
  fill(g, '#5f646d', P(-3, -9, 3, -9, 0, -5));
  eye(g, -6, -23, 2.6);
  eye(g, 6, -23, 2.6);
  blush(g, -11, -15);
  blush(g, 11, -15);
}

function owl(g: G): void {
  const B = '#9b7146', L = '#ecd9b6', D = '#6e4f2e';
  shape(g, '#ff9f1c', [E(-8, 38, 7, 4), E(8, 38, 7, 4)], 4);
  shape(g, B, [P(-18, -30, -16, -44, -6, -34), P(18, -30, 16, -44, 6, -34)], 4);
  const wingL = E(-20, 10, 7, 18, 0.2), wingR = E(20, 10, 7, 18, -0.2), body = E(0, 8, 21, 28);
  shape(g, B, [body, E(0, -18, 21, 18)]);
  clip(g, [body], () => {
    fill(g, L, E(0, 16, 13, 20));
    for (const [x, y] of [[-5, 8], [5, 8], [0, 16], [-5, 24], [5, 24]]) line(g, D, 2.5, x - 2.5, y, x, y + 3, x + 2.5, y);
  });
  shape(g, D, [wingL, wingR], 4);
  shape(g, L, [E(-9, -19, 9.5, 9.5), E(9, -19, 9.5, 9.5)], 3);
  fill(g, '#ffd23f', E(-9, -19, 6, 6), E(9, -19, 6, 6));
  fill(g, '#2a1d14', E(-9, -19, 3.4, 3.6), E(9, -19, 3.4, 3.6));
  fill(g, '#fff', E(-7.8, -20.4, 1.2, 1.2), E(10.2, -20.4, 1.2, 1.2));
  shape(g, '#ff9f1c', [P(-3.5, -13, 3.5, -13, 0, -6)], 3);
}

function seal(g: G): void {
  const S = '#8e9bab', L = '#c9d2dd', D = '#74808f';
  shape(g, D, [P(-30, 16, -48, 8, -44, 20, -48, 30, -30, 24)], 4);
  const body: PathFn = g2 => {
    g2.moveTo(-34, 22);
    g2.quadraticCurveTo(-30, 2, -4, 0);
    g2.quadraticCurveTo(10, -2, 12, -18);
    g2.quadraticCurveTo(14, -36, 28, -34);
    g2.quadraticCurveTo(42, -32, 40, -16);
    g2.quadraticCurveTo(38, 10, 22, 26);
    g2.quadraticCurveTo(4, 34, -34, 28);
    g2.closePath();
  };
  shape(g, S, [body]);
  clip(g, [body], () => fill(g, L, E(16, 18, 18, 14), E(32, -12, 8, 12)));
  shape(g, D, [E(6, 28, 13, 5, 0.2)], 4);
  fill(g, L, E(35, -18, 7, 5.5));
  fill(g, '#2a1d14', E(39, -21, 2.8, 2.2));
  line(g, INK, 1.2, 36, -16, 46, -14);
  line(g, INK, 1.2, 36, -17, 46, -19);
  eye(g, 27, -24, 3);
  blush(g, 22, -15);
}

function wolf(g: G): void {
  const W = '#f3f5f9', S = '#cfd6e2', D = '#aab3c2';
  shape(g, W, [P(-26, 2, -46, -8, -48, 6, -40, 16, -26, 12)]);
  fill(g, S, P(-40, -3, -46, -7, -47, 4));
  shape(g, D, [R(-16, 16, 9, 22, 4), R(10, 16, 9, 22, 4)]);
  shape(g, W, [P(8, -18, 10, -38, 20, -24), P(24, -24, 33, -38, 36, -18)], 4);
  fill(g, '#f7b6c2', P(11, -22, 12, -32, 17, -25), P(27, -25, 32, -32, 33, -21));
  shape(g, W, [E(-6, 10, 26, 15), R(-26, 16, 11, 23, 5), R(0, 16, 11, 23, 5), E(22, -10, 15, 13), P(28, -12, 44, -6, 42, 0, 28, 2)]);
  fill(g, S, E(-8, 2, 18, 7));
  fill(g, '#2a1d14', E(42, -5, 3, 2.4));
  line(g, INK, 1.6, 34, 0, 40, 0);
  eye(g, 23, -13, 2.8);
  blush(g, 16, -5);
}

function redpanda(g: G): void {
  const Rd = '#c8552b', D = '#3a2a24', W = '#fff4e6', L = '#e9884f';
  // A thick ringed tail curls up at the side.
  const tail: PathFn = g2 => {
    g2.moveTo(12, 30);
    g2.quadraticCurveTo(44, 36, 42, 8);
    g2.quadraticCurveTo(41, -4, 32, -2);
    g2.quadraticCurveTo(34, 18, 14, 18);
    g2.closePath();
  };
  shape(g, Rd, [tail]);
  clip(g, [tail], () => {
    for (const [x, y] of [[38, 2], [39, 14], [32, 24], [20, 24]]) fill(g, L, E(x, y, 4, 7, x > 34 ? 0 : 1.2));
  });
  shape(g, Rd, [P(-22, -22, -22, -40, -8, -30), P(22, -22, 22, -40, 8, -30)], 4);
  fill(g, W, P(-19, -26, -19, -35, -12, -29), P(19, -26, 19, -35, 12, -29));
  shape(g, D, [E(-12, 36, 9, 6), E(10, 36, 9, 6)], 4);
  shape(g, D, [E(-18, 12, 7, 13, 0.3), E(18, 12, 7, 13, -0.3)], 4);
  shape(g, Rd, [E(0, 16, 17, 20)]);
  fill(g, D, E(0, 22, 10, 12));
  shape(g, Rd, [E(0, -16, 21, 17)]);
  fill(g, W, E(-13, -9, 7, 6), E(13, -9, 7, 6), E(0, -8, 8, 7), E(-8, -24, 3.5, 2.5), E(8, -24, 3.5, 2.5));
  fill(g, '#2a1d14', E(0, -11, 3, 2.2));
  smile(g, 0, -9, 4);
  eye(g, -8, -17, 2.8);
  eye(g, 8, -17, 2.8);
}

Object.assign(ART, { tiger, hippo, rhino, kangaroo, koala, sloth, gorilla, parrot, owl, seal, wolf, redpanda });

// The ranger, who releases grown young to the wild. A small white bird sits on her hand.
Object.assign(ART, {
  ranger: (g: G) => {
    shape(g, '#fff', [E(25, 10, 9, 6), E(32, 5, 4.5, 4.5), P(16, 10, 8, 4, 12, 14)], 3);
    fill(g, '#ff9f1c', P(36, 4, 41, 6, 36, 8));
    fill(g, '#2a1d14', E(33, 4, 1, 1));
    person(g, { skin: '#e2b184', hair: '#5a3a22', shirt: '#b9a26a', style: 'cap', pants: '#5d6b3f' });
  },
});
