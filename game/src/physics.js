// physics.js — mesin fisika 2D verlet dari nol untuk RUNTUH!
// Satu-satunya yang tahu soal gerak: partikel, constraint jarak, dan
// tumbukan lingkaran terhadap segmen tanah. Tidak ada engine luar.
export const GRAVITY = 0.55;
export const AIR_DRAG = 0.999;
export const ITERATIONS = 6;

let nextParticleId = 1;
let nextConstraintId = 1;

/** Satu titik massa. px/py = posisi langkah sebelumnya (verlet). */
export class Particle {
  constructor(x, y, radius = 4, mass = 1, fixed = false) {
    this.id = nextParticleId++;
    this.x = x; this.y = y;
    this.px = x; this.py = y;
    this.r = radius;
    this.mass = mass;
    this.invMass = fixed ? 0 : 1 / mass;
    this.fixed = fixed;
    this.resting = false;
    this.groundContact = false;
  }
  get vx() { return this.x - this.px; }
  get vy() { return this.y - this.py; }
  nudge(dx, dy) { if (!this.fixed) { this.x += dx; this.y += dy; } }
}

/** Batang penghubung dua partikel. Putus kalau regangannya melewati breakStrain. */
export class Constraint {
  constructor(a, b, stiffness = 1, breakStrain = 0.35) {
    this.id = nextConstraintId++;
    this.a = a; this.b = b;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.stiffness = stiffness;
    this.breakStrain = breakStrain;
    this.broken = false;
    this.strain = 0;
  }
  solve() {
    if (this.broken) return 0;
    const dx = this.b.x - this.a.x;
    const dy = this.b.y - this.a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    this.strain = Math.abs(dist - this.rest) / this.rest;
    if (this.strain > this.breakStrain) { this.broken = true; return this.strain; }
    const diff = (dist - this.rest) / dist;
    const w = this.a.invMass + this.b.invMass;
    if (w === 0) return 0;
    const k = this.stiffness * 0.5;
    const ox = dx * diff * k;
    const oy = dy * diff * k;
    this.a.nudge(ox * (this.a.invMass / w) * 2, oy * (this.a.invMass / w) * 2);
    this.b.nudge(-ox * (this.b.invMass / w) * 2, -oy * (this.b.invMass / w) * 2);
    return 0;
  }
}

/** Segmen tanah/dinding statis: garis dari (x1,y1) ke (x2,y2). */
export class GroundSegment {
  constructor(x1, y1, x2, y2, kind = 'tanah') {
    this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2; this.kind = kind;
  }
}

/** Dunia fisika: daftar partikel, constraint, dan tanah. */
export class World {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.particles = [];
    this.constraints = [];
    this.ground = [];
    this.gravity = GRAVITY;
    this.wind = 0; // -1..1, dikali WIND_FORCE
    this.brokenThisStep = [];
    this.impactEvents = []; // {x, y, speed} untuk debu + suara
  }

  addParticle(p) { this.particles.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }
  addGround(seg) { this.ground.push(seg); return seg; }

  /** Partikel terdekat dalam radius r — untuk mengelas joint antar bagian. */
  findNear(x, y, radius) {
    let best = null, bestD = radius;
    for (const p of this.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  removeParticle(p) {
    this.particles = this.particles.filter((q) => q !== p);
    this.constraints = this.constraints.filter((c) => c.a !== p && c.b !== p);
  }

  /** Satu langkah simulasi: verlet -> constraint -> tumbukan. */
  step() {
    this.brokenThisStep = [];
    this.impactEvents = [];
    const g = this.gravity;
    const w = this.wind * 0.12;
    for (const p of this.particles) {
      if (p.fixed) continue;
      let vx = (p.x - p.px) * AIR_DRAG;
      let vy = (p.y - p.py) * AIR_DRAG;
      // Batasi kecepatan: partikel yang terlalu cepat bisa menembus tanah
      // dalam satu langkah (tunneling) lalu jatuh selamanya.
      const MAXV = 12;
      vx = Math.max(-MAXV, Math.min(MAXV, vx));
      vy = Math.max(-MAXV, Math.min(MAXV, vy));
      p.px = p.x; p.py = p.y;
      p.x += vx + w;
      // Gravitasi murni percepatan: massa tidak mengubah jatuhnya.
      // Massa hanya terasa lewat tumbukan & seberapa berat ia menekan balok.
      p.y += vy + g;
    }
    for (let i = 0; i < ITERATIONS; i++) {
      for (const c of this.constraints) {
        const broke = c.solve();
        if (c.broken && broke > 0) this.brokenThisStep.push(c);
      }
      this.collideAll();
    }
    this.collideAll();
    // Gesekan: sekali per langkah, partikel yang menyentuh tanah kehilangan
    // kecepatan mendatar — 1% kalau meluncur cepat, 15% kalau sudah pelan
    // (gesekan statis: kaki jembatan tidak bergeser saat ditabrak bola,
    // tapi bola yang melaju tetap menggelinding jauh).
    for (const p of this.particles) {
      if (p.groundContact && !p.fixed) {
        const vx = p.x - p.px;
        const f = Math.abs(vx) < 2 ? 0.85 : 0.99;
        p.px = p.x - vx * f;
        p.groundContact = false;
      }
    }
  }

  collideAll() {
    for (const p of this.particles) this.collideParticle(p);
    // partikel vs partikel (lingkaran)
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        if (a.fixed && b.fixed) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        a.nudge(-dx * push * (a.invMass / w), -dy * push * (a.invMass / w));
        b.nudge(dx * push * (b.invMass / w), dy * push * (b.invMass / w));
      }
    }
    // Deck: setiap constraint utuh juga permukaan — bola bisa menggelinding
    // di atas balok/papan, dan bebannya diteruskan ke ujung-ujung balok
    // (jadi jembatan bisa melengkung lalu putus kalau terlalu berat).
    for (const c of this.constraints) {
      if (c.broken) continue;
      const ax = c.a.x, ay = c.a.y, bx = c.b.x, by = c.b.y;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy || 1;
      for (const p of this.particles) {
        if (p === c.a || p === c.b) continue;
        let t = ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
        const clamped = t <= 0 || t >= 1;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + dx * t, cy = ay + dy * t;
        if (clamped) {
          // Ujung deck berperilaku seperti tanjakan: dorong tegak lurus
          // segmen, bukan radial dari ujungnya — bola menggelinding NAIK
          // ke atas balok, bukan terpental balik ke kiri.
          const segLen = Math.sqrt(len2);
          const ux = dx / segLen, uy = dy / segLen;
          // Jarak bola dari ujung sepanjang segmen: hanya yang dekat ujung.
          const along = (p.x - cx) * ux + (p.y - cy) * uy;
          const past = t === 0 ? -along : along;
          if (past > p.r + 3) continue;
          let nx = -uy, ny = ux;
          if (nx * (p.x - cx) + ny * (p.y - cy) < 0) { nx = -nx; ny = -ny; }
          const s = Math.abs((p.x - cx) * nx + (p.y - cy) * ny);
          const minD = p.r + 3;
          if (s >= minD) continue;
          const push = minD - s;
          const w = p.invMass + c.a.invMass + c.b.invMass;
          if (w === 0) continue;
          p.nudge(nx * push * (p.invMass / w) * 3, ny * push * (p.invMass / w) * 3);
          c.a.nudge(-nx * push * (c.a.invMass / w) * (1 - t) * 0.4, -ny * push * (c.a.invMass / w) * (1 - t) * 0.4);
          c.b.nudge(-nx * push * (c.b.invMass / w) * t * 0.4, -ny * push * (c.b.invMass / w) * t * 0.4);
          p.groundContact = true;
          continue;
        }
        const ox = p.x - cx, oy = p.y - cy;
        const d = Math.hypot(ox, oy);
        const min = p.r + 3;
        if (d >= min || d < 0.0001) continue;
        const push = (min - d) / d;
        const w = p.invMass + c.a.invMass + c.b.invMass;
        if (w === 0) continue;
        p.nudge(ox * push * (p.invMass / w) * 3, oy * push * (p.invMass / w) * 3);
        c.a.nudge(-ox * push * (c.a.invMass / w) * (1 - t) * 0.4, -oy * push * (c.a.invMass / w) * (1 - t) * 0.4);
        c.b.nudge(-ox * push * (c.b.invMass / w) * t * 0.4, -oy * push * (c.b.invMass / w) * t * 0.4);
        p.groundContact = true;
      }
    }
  }

  collideParticle(p) {
    // dinding kiri/kanan/atas
    if (p.x < p.r) { p.x = p.r; }
    if (p.x > this.width - p.r) { p.x = this.width - p.r; }
    if (p.y < p.r) { p.y = p.r; }
    // tanah: segmen
    for (const s of this.ground) {
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
      const len2 = dx * dx + dy * dy || 1;
      let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
      const ox = p.x - cx, oy = p.y - cy;
      const d = Math.hypot(ox, oy);
      if (d < p.r && d > 0.0001) {
        const push = (p.r - d) / d;
        const beforeVy = p.vy;
        p.x += ox * push; p.y += oy * push;
        p.groundContact = true;
        // gesekan: redam gerak menyamping saat mendarat
        if (Math.abs(beforeVy) > 3) {
          this.impactEvents.push({ x: p.x, y: p.y, speed: Math.abs(beforeVy) });
        }
        p.px += ox * push * 0.25;
      }
    }
    // Tangkap partikel yang sempat lolos ke bawah permukaan datar: dorong
    // kembali ke atas dan matikan kecepatan jatuhnya.
    for (const s of this.ground) {
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
      if (Math.abs(dy) > Math.abs(dx) * 0.5) continue; // bukan permukaan datar
      if (p.x < Math.min(s.x1, s.x2) - p.r || p.x > Math.max(s.x1, s.x2) + p.r) continue;
      const t = dx === 0 ? 0 : (p.x - s.x1) / dx;
      const surfY = s.y1 + dy * Math.max(0, Math.min(1, t));
      // Hanya partikel yang menembus dari ATAS (py masih di atas permukaan):
      // partikel yang memang bersandar di tanah datar di bawah ujung tanjakan
      // tidak boleh ikut terangkat.
      if (p.y > surfY && p.py < surfY && p.y - surfY < p.r + 6) {
        p.y = surfY - p.r;
        p.py = p.y;
      }
    }
  }

  /** Titik tertinggi (y terkecil) dari semua partikel yang tidak tetap. */
  topY() {
    let top = Infinity;
    for (const p of this.particles) if (!p.fixed && p.y < top) top = p.y;
    return top === Infinity ? null : top;
  }

  clearDynamic() {
    this.particles = this.particles.filter((p) => p.fixed);
    this.constraints = [];
  }
}
