// parts.js — definisi bagian bangunan dan cara merakitnya dari partikel.
// Setiap bagian adalah grup partikel + constraint; main.js hanya memanggil
// builder di sini, tidak pernah merakit partikel secara manual.
import { Particle, Constraint } from './physics.js';

export const PART_TYPES = [
  { id: 'balok', key: '1', name: 'Balok', icon: '▬', desc: 'Seret 2 titik: balok kayu' },
  { id: 'papan', key: '2', name: 'Papan', icon: '▭', desc: 'Klik: papan lebar' },
  { id: 'blok', key: '3', name: 'Blok Batu', icon: '■', desc: 'Klik: blok berat' },
  { id: 'roda', key: '4', name: 'Roda', icon: '◉', desc: 'Klik: roda yang menggelinding' },
  { id: 'tali', key: '5', name: 'Tali', icon: '〜', desc: 'Seret: tali lentur' },
  { id: 'bola', key: '6', name: 'Bola Batu', icon: '●', desc: 'Klik: bola penghancur' },
  { id: 'beban', key: '7', name: 'Beban Besi', icon: '⬢', desc: 'Klik: beban super berat' },
];

const WOOD_BREAK = 0.32;   // balok kayu putus kalau meregang 32%
const ROPE_BREAK = 0.55;   // tali lebih lentur
const PLANK_BREAK = 0.22;

/** Satu bagian: kumpulan partikel + constraint + info gambar. */
export class Part {
  constructor(kind, particles, constraints, draw) {
    this.kind = kind;
    this.particles = particles;
    this.constraints = constraints;
    this.draw = draw; // 'beam' | 'plank' | 'block' | 'wheel' | 'rope' | 'ball' | 'weight'
    this.bornAt = Date.now();
  }
  get broken() { return this.constraints.some((c) => c.broken); }
  get cx() { return this.particles.reduce((s, p) => s + p.x, 0) / this.particles.length; }
  get cy() { return this.particles.reduce((s, p) => s + p.y, 0) / this.particles.length; }
}

function link(world, a, b, stiffness, breakStrain) {
  const c = new Constraint(a, b, stiffness, breakStrain);
  world.addConstraint(c);
  return c;
}

function particle(world, x, y, r, mass, fixed = false) {
  const p = new Particle(x, y, r, mass, fixed);
  world.addParticle(p);
  return p;
}

/**
 * Titik struktural: pakai ulang partikel yang sudah ada dalam 8 px (las joint),
 * supaya dua balok yang bertemu di satu titik benar-benar tersambung menjadi
 * satu sendi — bukan dua partikel yang kebetulan menumpuk lalu berpisah.
 */
function joint(world, x, y, r, mass) {
  return world.findNear(x, y, 8) ?? particle(world, x, y, r, mass);
}

/**
 * Ujung balok: pakai ulang partikel joint yang ada, atau buat baru — dan bila
 * titik baru itu menapak permukaan datar (tanah/tebing), ia menjadi jangkar
 * tetap (fixed): kaki jembatan tidak terseret saat ditabrak bola, persis
 * seperti balok yang dipaku ke tanah. Hanya balok yang berjangkar; papan,
 * blok, dan tali tetap bebas bergerak.
 */
function beamEnd(world, x, y) {
  const existing = world.findNear(x, y, 8);
  if (existing) return existing;
  const p = particle(world, x, y, 4, 3);
  for (const s of world.ground) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    if (Math.abs(dy) > Math.abs(dx) * 0.5) continue; // hanya permukaan datar
    const len2 = dx * dx + dy * dy || 1;
    let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
    if (Math.hypot(p.x - cx, p.y - cy) < 6 && p.y <= cy + 6) {
      p.fixed = true;
      p.invMass = 0;
      break;
    }
  }
  return p;
}

/** Balok: dua ujung + constraint kayu. Panjang dibatasi 24..260 px.
 *  Balok panjang dibagi menjadi segmen-segmen (~70 px) dengan partikel tengah,
 *  supaya deck bisa melengkung di bawah beban lalu putus di tengah — balok
 *  dua titik saja terlalu kaku dan tidak pernah putus. */
export function buildBeam(world, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 24) return null;
  const cl = Math.min(len, 260);
  const k = cl / len;
  const bx2 = x1 + (x2 - x1) * k, by2 = y1 + (y2 - y1) * k;
  const segs = cl > 200 ? Math.max(2, Math.round(cl / 70)) : 1;
  const pts = [beamEnd(world, x1, y1)];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    pts.push(particle(world, x1 + (bx2 - x1) * t, y1 + (by2 - y1) * t, 4, 3));
  }
  pts.push(beamEnd(world, bx2, by2));
  const cs = [];
  for (let i = 0; i < segs; i++) cs.push(link(world, pts[i], pts[i + 1], 1, WOOD_BREAK));
  return new Part('balok', pts, cs, 'beam');
}

/** Papan: persegi 96x16 dari 4 partikel + diagonal, bisa diputar. */
export function buildPlank(world, x, y, angleDeg = 0) {
  const w = 96, h = 16;
  const a = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const corner = (lx, ly) => joint(world, x + lx * cos - ly * sin, y + lx * sin + ly * cos, 5, 2.5);
  const p1 = corner(-w / 2, -h / 2), p2 = corner(w / 2, -h / 2);
  const p3 = corner(w / 2, h / 2), p4 = corner(-w / 2, h / 2);
  const cs = [
    link(world, p1, p2, 1, PLANK_BREAK), link(world, p2, p3, 1, PLANK_BREAK),
    link(world, p3, p4, 1, PLANK_BREAK), link(world, p4, p1, 1, PLANK_BREAK),
    link(world, p1, p3, 1, PLANK_BREAK), link(world, p2, p4, 1, PLANK_BREAK),
  ];
  return new Part('papan', [p1, p2, p3, p4], cs, 'plank');
}

/** Blok batu: kotak 44x44, berat, susah digeser. */
export function buildBlock(world, x, y) {
  const s = 22;
  const p1 = joint(world, x - s, y - s, 5, 3);
  const p2 = joint(world, x + s, y - s, 5, 3);
  const p3 = joint(world, x + s, y + s, 5, 3);
  const p4 = joint(world, x - s, y + s, 5, 3);
  const cs = [
    link(world, p1, p2, 1, 0.5), link(world, p2, p3, 1, 0.5),
    link(world, p3, p4, 1, 0.5), link(world, p4, p1, 1, 0.5),
    link(world, p1, p3, 1, 0.5), link(world, p2, p4, 1, 0.5),
  ];
  return new Part('blok', [p1, p2, p3, p4], cs, 'block');
}

/** Roda: satu partikel lingkaran besar yang menggelinding. */
export function buildWheel(world, x, y) {
  const p = particle(world, x, y, 19, 2.2);
  return new Part('roda', [p], [], 'wheel');
}

/** Tali: rantai partikel tiap 14 px mengikuti seretan mouse. */
export function buildRope(world, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 20) return null;
  const n = Math.max(2, Math.min(16, Math.round(len / 14)));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t;
    // Ujung tali mengelas ke bagian yang disentuhnya; titik tengah selalu baru.
    pts.push(i === 0 || i === n ? joint(world, px, py, 3, 0.4) : particle(world, px, py, 3, 0.4));
  }
  const cs = [];
  for (let i = 0; i < n; i++) cs.push(link(world, pts[i], pts[i + 1], 1, ROPE_BREAK));
  return new Part('tali', pts, cs, 'rope');
}

/** Bola batu: penghancur berat, radius 26. */
export function buildBoulder(world, x, y) {
  const p = particle(world, x, y, 26, 7);
  return new Part('bola', [p], [], 'ball');
}

/** Beban besi: kotak kecil super berat untuk uji beban jembatan. */
export function buildWeight(world, x, y) {
  const s = 13;
  const p1 = joint(world, x - s, y - s, 4, 4);
  const p2 = joint(world, x + s, y - s, 4, 4);
  const p3 = joint(world, x + s, y + s, 4, 4);
  const p4 = joint(world, x - s, y + s, 4, 4);
  const cs = [
    link(world, p1, p2, 1, 0.6), link(world, p2, p3, 1, 0.6),
    link(world, p3, p4, 1, 0.6), link(world, p4, p1, 1, 0.6),
    link(world, p1, p3, 1, 0.6),
  ];
  return new Part('beban', [p1, p2, p3, p4], cs, 'weight');
}

export const BUILDERS = {
  balok: buildBeam,
  papan: (w, x, y, angle) => buildPlank(w, x, y, angle),
  blok: (w, x, y) => buildBlock(w, x, y),
  roda: (w, x, y) => buildWheel(w, x, y),
  tali: buildRope,
  bola: (w, x, y) => buildBoulder(w, x, y),
  beban: (w, x, y) => buildWeight(w, x, y),
};
