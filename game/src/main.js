// main.js — orkestrator game RUNTUH!
// Memegang state (mode Bangun/Play, alat aktif, tantangan aktif), loop
// requestAnimationFrame, dan jembatan antara physics/parts/renderer/input/ui.
import { World, GroundSegment } from './physics.js';
import { PART_TYPES, BUILDERS, buildBoulder } from './parts.js';
import { Renderer } from './renderer.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { CHALLENGES, ChallengeRun, injectBuilders } from './challenges.js';
import { SoundBank } from './audio.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
const GROUND_Y = 560;
const GAP_LEFT = 560;
const GAP_RIGHT = 760;

injectBuilders({ buildBoulder });

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.world = new World(WORLD_W, WORLD_H);
    this.renderer = new Renderer(canvas);
    this.sound = new SoundBank();
    this.parts = [];
    this.history = []; // tumpukan undo: snapshot posisi partikel
    this.tool = 'balok';
    this.playing = false;
    this.ghost = null;
    this.time = 0;
    this.rotation = 0;
    this.gravityLevel = 1; // 0: Bulan, 1: Bumi, 2: Berat
    this.windOn = false;
    this.windDir = 1;
    this.brokenCount = 0;
    this.challengeId = 'jembatan';
    this.run = new ChallengeRun(CHALLENGES[0]);
    this.selected = null;
    this._buildGround();
    this.ui = new UI(this);
    this.input = new Input(canvas, this);
    this.ui.selectTool(this.tool);
    this.ui.selectChallenge(this.challengeId);
    this._seedStarterScene();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _buildGround() {
    const w = this.world;
    w.addGround(new GroundSegment(0, GROUND_Y, GAP_LEFT, GROUND_Y, 'tanah'));
    w.addGround(new GroundSegment(GAP_RIGHT, GROUND_Y, WORLD_W, GROUND_Y, 'tanah'));
    // dinding jurang + dasar jurang
    w.addGround(new GroundSegment(GAP_LEFT, GROUND_Y, GAP_LEFT, 640, 'tebing'));
    w.addGround(new GroundSegment(GAP_RIGHT, 640, GAP_RIGHT, GROUND_Y, 'tebing'));
    w.addGround(new GroundSegment(GAP_LEFT, 640, GAP_RIGHT, 640, 'dasar'));
    // landasan peluncur: tanjakan menurun dari kiri atas ke kanan bawah,
    // bola jatuh di puncaknya lalu meluncur ke kanan.
    w.addGround(new GroundSegment(60, 470, 300, GROUND_Y, 'ramp'));
  }

  /** Adegan awal: jembatan setengah jadi + menara kecil, supaya layar pertama hidup. */
  _seedStarterScene() {
    const w = this.world;
    const beam = (x1, y1, x2, y2) => {
      const p = BUILDERS.balok(w, x1, y1, x2, y2);
      if (p) this.parts.push(p);
      return p;
    };
    // jembatan segitiga di atas jurang — deck di atas, rangka DI BAWAH deck
    // (diagonal di atas deck akan menghalangi bola yang lewat!)
    beam(520, 556, 660, 556);
    beam(660, 556, 800, 556);
    beam(520, 556, 660, 620);
    beam(660, 620, 800, 556);
    beam(660, 556, 660, 640);
    // menara kecil di kanan: papan menapak tanah, blok di atasnya
    const plank = BUILDERS.papan(w, 1150, 552, 0);
    if (plank) this.parts.push(plank);
    const block = BUILDERS.blok(w, 1150, 522);
    if (block) this.parts.push(block);
    // roda di kanan menunggu
    const wheel = BUILDERS.roda(w, 1080, 540);
    if (wheel) this.parts.push(wheel);
  }

  // ---------------------------------------------------------- alat & aksi
  selectTool(id) {
    this.tool = id;
    this.sound.click();
    this.ui.selectTool(id);
  }

  selectToolByIndex(i) {
    const all = [...PART_TYPES.map((p) => p.id), 'pindah', 'hapus'];
    if (all[i]) this.selectTool(all[i]);
  }

  selectChallenge(id) {
    this.challengeId = id;
    const ch = CHALLENGES.find((c) => c.id === id);
    this.run = new ChallengeRun(ch);
    this.ui.selectChallenge(id);
    this.ui.hideResult();
    this.sound.click();
  }

  resetChallenge() {
    this.run = new ChallengeRun(CHALLENGES.find((c) => c.id === this.challengeId));
    this.ui.hideResult();
    this.ui.updateChallenge(this.run);
  }

  placeAt(tool, x, y) {
    if (this.playing) return;
    this._pushHistory();
    let part = null;
    if (tool === 'papan') part = BUILDERS.papan(this.world, x, y, this.rotation);
    else if (tool === 'blok') part = BUILDERS.blok(this.world, x, y);
    else if (tool === 'roda') part = BUILDERS.roda(this.world, x, y);
    else if (tool === 'bola') part = BUILDERS.bola(this.world, x, y);
    else if (tool === 'beban') part = BUILDERS.beban(this.world, x, y);
    if (part) {
      this.parts.push(part);
      this.sound.thud(0.5);
    }
  }

  placeDrag(tool, x1, y1, x2, y2) {
    if (this.playing) return;
    this._pushHistory();
    let part = null;
    if (tool === 'balok') part = BUILDERS.balok(this.world, x1, y1, x2, y2);
    else if (tool === 'tali') part = BUILDERS.tali(this.world, x1, y1, x2, y2);
    if (part) {
      this.parts.push(part);
      this.sound.click();
    } else {
      this.history.pop();
    }
  }

  partAt(x, y, radius = 26) {
    let best = null, bestD = radius;
    for (const part of this.parts) {
      for (const p of part.particles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = part; }
      }
    }
    return best;
  }

  movePart(part, cx, cy) {
    const dx = cx - part.cx, dy = cy - part.cy;
    for (const p of part.particles) {
      p.x += dx; p.y += dy; p.px += dx; p.py += dy;
    }
  }

  deleteAt(x, y) {
    const part = this.partAt(x, y, 30);
    if (!part) return;
    this._pushHistory();
    this._removePart(part);
    this.sound.snap();
  }

  deleteSelected() {
    if (this.selected) this.deleteAt(this.selected.cx, this.selected.cy);
  }

  _removePart(part) {
    this.parts = this.parts.filter((q) => q !== part);
    // Hapus constraint milik bagian ini; partikel joint yang masih dipakai
    // bagian lain harus tetap hidup.
    this.world.constraints = this.world.constraints.filter((c) => !part.constraints.includes(c));
    for (const p of part.particles) {
      const stillUsed = this.parts.some((q) => q.particles.includes(p));
      if (!stillUsed) this.world.removeParticle(p);
    }
  }

  clearAll() {
    if (this.playing) return;
    this._pushHistory();
    for (const part of [...this.parts]) this._removePart(part);
    this.brokenCount = 0;
    this.resetChallenge();
  }

  _pushHistory() {
    const snap = this.parts.map((part) => ({
      part,
      pos: part.particles.map((p) => ({ x: p.x, y: p.y, px: p.px, py: p.py })),
    }));
    this.history.push(snap);
    if (this.history.length > 40) this.history.shift();
  }

  undo() {
    if (this.playing) return;
    const snap = this.history.pop();
    if (!snap) return;
    // Kembalikan: hapus bagian yang lahir setelah snapshot, pulihkan posisi.
    const snapParts = new Set(snap.map((s) => s.part));
    for (const part of [...this.parts]) {
      if (!snapParts.has(part)) this._removePart(part);
    }
    for (const s of snap) {
      if (!this.parts.includes(s.part)) {
        // Bagian yang tadi dihapus: kembalikan partikel & constraint ke dunia.
        this.parts.push(s.part);
        for (const p of s.part.particles) this.world.addParticle(p);
        for (const c of s.part.constraints) this.world.addConstraint(c);
      }
      s.part.particles.forEach((p, i) => {
        p.x = s.pos[i].x; p.y = s.pos[i].y; p.px = s.pos[i].px; p.py = s.pos[i].py;
      });
      for (const c of s.part.constraints) c.broken = false;
    }
    this.sound.click();
  }

  rotateStep() { this.rotation = (this.rotation + 15) % 180; }

  cycleGravity() {
    this.gravityLevel = (this.gravityLevel + 1) % 3;
    const g = [0.22, 0.55, 0.95][this.gravityLevel];
    this.world.gravity = g;
    this.sound.click();
  }

  toggleWind() {
    this.windOn = !this.windOn;
    this.world.wind = this.windOn ? this.windDir : 0;
    if (this.windOn) this.windDir *= -1;
    this.sound.click();
  }

  toggleSound() {
    this.sound.enabled = !this.sound.enabled;
    const b = document.getElementById('btn-sound');
    if (b) b.textContent = this.sound.enabled ? '🔊 Suara: Nyala' : '🔇 Suara: Mati';
  }

  togglePlay() {
    if (!this.playing) {
      this.playing = true;
      this.run.begin(this.world, this.parts);
      this.ui.hideResult();
      this.sound.click();
    } else {
      this.playing = false;
      this.run.state = 'idle';
      this.ui.updateChallenge(this.run);
    }
  }

  // ---------------------------------------------------------- loop
  _loop(t) {
    const dt = 1 / 60;
    this.time += dt;
    if (this.playing) {
      this.world.step();
      const broke = this.world.brokenThisStep;
      if (broke.length > 0) {
        this.brokenCount += broke.length;
        this.sound.snap();
        this.renderer.addShake(4 + broke.length * 2);
        for (const c of broke) {
          this.renderer.spawnDust((c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, 8, '#d8b98a');
        }
      }
      for (const ev of this.world.impactEvents) {
        this.renderer.spawnDust(ev.x, ev.y, Math.min(10, Math.round(ev.speed)), '#c9b18a');
        if (ev.speed > 5) this.sound.thud(ev.speed / 8);
      }
      // derit kalau ada balok sangat tegang
      for (const c of this.world.constraints) {
        if (!c.broken && c.strain > 0.22) { this.sound.creak(); break; }
      }
      const changed = this.run.update(dt, this.world, this.parts);
      if (changed) {
        if (this.run.state === 'success') {
          this.sound.fanfare();
          this.renderer.flash = 1;
        } else {
          this.sound.fail();
          this.renderer.addShake(8);
        }
        this.ui.showResult(this.run);
      }
      this.ui.updateChallenge(this.run);
    }
    this.renderer.draw({
      parts: this.parts,
      ghost: this.playing ? null : this.ghost,
      time: this.time,
      challengeId: this.challengeId,
    });
    this._updateStatus();
    requestAnimationFrame(this._loop);
  }

  _updateStatus() {
    const top = this.world.topY();
    const height = top === null ? '—' : `${Math.max(0, Math.round(GROUND_Y - top))} px`;
    const ball = this.run.launcherBall ? this.run.launcherBall.particles[0] : null;
    const distance = ball ? `${Math.max(0, Math.round(ball.x - 150))} px` : '—';
    const gravLabels = ['Bulan 🌙', 'Bumi 🌍', 'Berat 🪨'];
    this.ui.updateStatus({
      parts: this.parts.length,
      broken: this.brokenCount,
      height,
      distance,
      gravityLabel: gravLabels[this.gravityLevel],
      windLabel: this.windOn ? (this.world.wind > 0 ? '→ Kanan' : '← Kiri') : 'Mati',
      playing: this.playing,
    });
  }

  // ---------------------------------------------------------- API demo (untuk screenshot & tes)
  /** Bangun adegan demo bernama: 'jembatan' | 'menara' | 'peluncur' | 'runtuh'. */
  buildDemo(name) {
    this.playing = false;
    this.clearAll();
    const w = this.world;
    if (name === 'jembatan' || name === 'runtuh') {
      const beam = (x1, y1, x2, y2) => {
        const p = BUILDERS.balok(w, x1, y1, x2, y2);
        if (p) this.parts.push(p);
        return p;
      };
      if (name === 'jembatan') {
        beam(520, 556, 660, 556); beam(660, 556, 800, 556);
        // Rangka gantung DI BAWAH deck — diagonal di atas deck menghalangi bola.
        beam(520, 556, 660, 620); beam(660, 620, 800, 556);
      }
      const wheel = BUILDERS.roda(w, 1080, 540); if (wheel) this.parts.push(wheel);
      if (name === 'jembatan') {
        // Pilar tengah ke dasar jurang — jembatan demo harus kuat menahan bola.
        beam(660, 556, 660, 640);
      }
      if (name === 'runtuh') {
        // SATU balok panjang tanpa penahan melintasi jurang + bola jatuh dari
        // atas tepat di tengahnya: balok pasti putus, menara ikut roboh.
        beam(520, 556, 780, 556);
        const drop = BUILDERS.bola(w, 650, 180);
        if (drop) this.parts.push(drop);
        // Menara miring curam: tiap blok geser 14 px, roboh begitu Play ditekan.
        for (let i = 0; i < 5; i++) {
          const b = BUILDERS.blok(w, 950 + i * 14, 538 - i * 46);
          if (b) this.parts.push(b);
        }
        const top = BUILDERS.bola(w, 1020, 300);
        if (top) this.parts.push(top);
      }
    }
    if (name === 'menara') {
      // Menara menapak tanah datar kiri (x=320): blok bawah menapak, tiap
      // tingkat menumpuk rapat. Bukan di atas jurang — menara harus berdiri
      // di tanah, bukan melayang.
      for (let i = 0; i < 4; i++) {
        const b = BUILDERS.blok(w, 320, 538 - i * 46);
        if (b) this.parts.push(b);
      }
      const plank = BUILDERS.papan(w, 320, 370, 0); if (plank) this.parts.push(plank);
      const ball = BUILDERS.bola(w, 320, 336); if (ball) this.parts.push(ball);
    }
    if (name === 'peluncur') {
      // Bola tantangan datang dari begin() tantangan; di sini hanya target
      // yang bisa dirobohkan: roda + blok di jalur luncur.
      const wheel = BUILDERS.roda(w, 420, 540); if (wheel) this.parts.push(wheel);
      const tower = BUILDERS.blok(w, 900, 538); if (tower) this.parts.push(tower);
      const plank = BUILDERS.papan(w, 700, 552, 0); if (plank) this.parts.push(plank);
    }
    this.history = [];
  }
}

// Boot saat DOM siap.
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game');
  const game = new Game(canvas);
  window.__runtuh = game; // hook untuk tes otomatis & screenshot
});
