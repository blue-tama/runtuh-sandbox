// input.js — mouse + keyboard untuk membangun.
// Klik-seret membuat balok/tali, klik menaruh bagian lain, seret memindah
// bagian saat mode Bangun, klik kanan/hapus menghapus. Semua koordinat
// dikonversi dari layar ke dunia canvas (canvas 1280x720, diskalakan CSS).
export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.mouse = { x: 0, y: 0, down: false };
    this.dragStart = null;   // {x, y} awal seretan balok/tali
    this.dragPart = null;    // bagian yang sedang dipindah
    this.dragOffset = { x: 0, y: 0 };
    this._bind();
  }

  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  _bind() {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('dragstart', (e) => e.preventDefault());

    c.addEventListener('mousedown', (e) => {
      const p = this.toWorld(e.clientX, e.clientY);
      this.mouse.down = true;
      this.mouse.x = p.x; this.mouse.y = p.y;
      if (e.button === 2) { this.game.deleteAt(p.x, p.y); return; }
      if (this.game.tool === 'hapus') { this.game.deleteAt(p.x, p.y); return; }
      if (this.game.playing) {
        // Saat Play: seret = dorong benda (lempar).
        this.dragPart = this.game.partAt(p.x, p.y);
        if (this.dragPart) {
          this.dragOffset.x = p.x - this.dragPart.cx;
          this.dragOffset.y = p.y - this.dragPart.cy;
        }
        return;
      }
      // Mode bangun: seret bagian yang sudah ada = pindah.
      const existing = this.game.partAt(p.x, p.y);
      if (existing && (this.game.tool === 'pindah' || e.altKey)) {
        this.dragPart = existing;
        this.dragOffset.x = p.x - existing.cx;
        this.dragOffset.y = p.y - existing.cy;
        return;
      }
      if (this.game.tool === 'balok' || this.game.tool === 'tali') {
        this.dragStart = { x: p.x, y: p.y };
      } else {
        this.game.placeAt(this.game.tool, p.x, p.y);
      }
    });

    c.addEventListener('mousemove', (e) => {
      const p = this.toWorld(e.clientX, e.clientY);
      this.mouse.x = p.x; this.mouse.y = p.y;
      if (this.dragPart) {
        const nx = p.x - this.dragOffset.x;
        const ny = p.y - this.dragOffset.y;
        this.game.movePart(this.dragPart, nx, ny);
        return;
      }
      if (this.dragStart) {
        this.game.ghost = {
          kind: 'drag', x1: this.dragStart.x, y1: this.dragStart.y, x2: p.x, y2: p.y,
        };
      } else if (!this.game.playing) {
        const r = { balok: 0, papan: 48, blok: 22, roda: 19, tali: 0, bola: 26, beban: 13 }[this.game.tool];
        this.game.ghost = this.game.tool === 'balok' || this.game.tool === 'tali'
          ? null
          : { kind: 'dot', x: p.x, y: p.y, r: r || 12 };
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (this.dragStart) {
        const p = this.toWorld(e.clientX, e.clientY);
        this.game.placeDrag(this.game.tool, this.dragStart.x, this.dragStart.y, p.x, p.y);
        this.dragStart = null;
        this.game.ghost = null;
      }
      this.dragPart = null;
      this.mouse.down = false;
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();
      if (k === ' ') { e.preventDefault(); this.game.togglePlay(); }
      else if (k === 'r') { this.game.rotateStep(); }
      else if (k === 'delete' || k === 'backspace') { this.game.deleteSelected(); }
      else if (k === 'u' || (e.ctrlKey && k === 'z')) { e.preventDefault(); this.game.undo(); }
      else if (k === 'c' && e.ctrlKey) { /* biarkan copy */ }
      else if (k === 'g') { this.game.cycleGravity(); }
      else if (k === 'w') { this.game.toggleWind(); }
      else if (k === 'escape') { this.game.ghost = null; this.dragStart = null; }
      else if (/^[1-8]$/.test(k)) { this.game.selectToolByIndex(Number(k) - 1); }
    });
  }
}
