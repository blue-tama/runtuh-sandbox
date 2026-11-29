// ui.js — toolbar, kartu tantangan, dan panel status (DOM, di luar canvas).
// Semua teks berbahasa Indonesia; panel diperbarui tiap frame oleh main.js.
import { PART_TYPES } from './parts.js';
import { CHALLENGES, starsText } from './challenges.js';

export class UI {
  constructor(game) {
    this.game = game;
    this.toolbar = document.getElementById('toolbar');
    this.challengeList = document.getElementById('challenges');
    this.statusEl = document.getElementById('status');
    this.resultEl = document.getElementById('result');
    this.toolButtons = new Map();
    this._buildToolbar();
    this._buildChallenges();
    this._bindControls();
  }

  _buildToolbar() {
    const tools = [
      ...PART_TYPES.map((p) => ({ id: p.id, label: `${p.icon} ${p.name}`, title: `${p.desc} (tombol ${p.key})` })),
      { id: 'pindah', label: '✥ Pindah', title: 'Seret bagian yang sudah ada (atau Alt+seret)' },
      { id: 'hapus', label: '✕ Hapus', title: 'Klik bagian untuk menghapus (atau klik kanan)' },
    ];
    for (const t of tools) {
      const b = document.createElement('button');
      b.className = 'tool';
      b.textContent = t.label;
      b.title = t.title;
      b.dataset.tool = t.id;
      b.addEventListener('click', () => this.game.selectTool(t.id));
      this.toolbar.appendChild(b);
      this.toolButtons.set(t.id, b);
    }
  }

  _buildChallenges() {
    for (const ch of CHALLENGES) {
      const card = document.createElement('button');
      card.className = 'challenge';
      card.id = `ch-${ch.id}`;
      card.innerHTML = `<b>${ch.name}</b><span>${ch.goal}</span><em>${ch.hint}</em><i class="ch-state">Belum dimainkan</i>`;
      card.addEventListener('click', () => this.game.selectChallenge(ch.id));
      this.challengeList.appendChild(card);
    }
  }

  _bindControls() {
    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };
    bind('btn-play', () => this.game.togglePlay());
    bind('btn-undo', () => this.game.undo());
    bind('btn-clear', () => this.game.clearAll());
    bind('btn-gravity', () => this.game.cycleGravity());
    bind('btn-wind', () => this.game.toggleWind());
    bind('btn-sound', () => this.game.toggleSound());
    bind('btn-reset', () => this.game.resetChallenge());
  }

  selectTool(id) {
    for (const [key, b] of this.toolButtons) b.classList.toggle('active', key === id);
  }

  selectChallenge(id) {
    for (const ch of CHALLENGES) {
      const el = document.getElementById(`ch-${ch.id}`);
      if (el) el.classList.toggle('active', ch.id === id);
    }
  }

  /** Panel status: bagian, beban, tinggi, jarak, runtuh, gravitasi, angin. */
  updateStatus(s) {
    this.statusEl.innerHTML =
      `Bagian: <b>${s.parts}</b> &nbsp;•&nbsp; Balok putus: <b>${s.broken}</b>` +
      ` &nbsp;•&nbsp; Tinggi: <b>${s.height}</b> &nbsp;•&nbsp; Jarak bola: <b>${s.distance}</b>` +
      ` &nbsp;•&nbsp; Gravitasi: <b>${s.gravityLabel}</b> &nbsp;•&nbsp; Angin: <b>${s.windLabel}</b>` +
      ` &nbsp;•&nbsp; Mode: <b>${s.playing ? '▶ JALAN' : '❚❚ BANGUN'}</b>`;
    const playBtn = document.getElementById('btn-play');
    if (playBtn) playBtn.textContent = s.playing ? '⏸ Jeda (Spasi)' : '▶ Main (Spasi)';
    const windBtn = document.getElementById('btn-wind');
    if (windBtn) windBtn.textContent = `Angin: ${s.windLabel} (W)`;
    const gravBtn = document.getElementById('btn-gravity');
    if (gravBtn) gravBtn.textContent = `Gravitasi: ${s.gravityLabel} (G)`;
  }

  /** Kartu tantangan: status + bintang + pesan. */
  updateChallenge(run) {
    const el = document.getElementById(`ch-${run.challenge.id}`);
    if (!el) return;
    const stateEl = el.querySelector('.ch-state');
    const map = {
      idle: 'Belum dimainkan',
      running: run.message || 'Berjalan…',
      success: `✅ BERHASIL ${starsText(run.stars)} — ${run.message} (skor ${run.score})`,
      failed: `❌ ${run.message}`,
    };
    stateEl.textContent = map[run.state] || '';
    el.classList.toggle('done', run.state === 'success');
    el.classList.toggle('fail', run.state === 'failed');
  }

  /** Panel hasil besar di tengah bawah saat tantangan selesai. */
  showResult(run) {
    clearTimeout(this._resultTimer);
    if (run.state === 'success') {
      this.resultEl.className = 'result show success';
      this.resultEl.innerHTML =
        `<b>🎉 ${run.challenge.name} BERHASIL!</b><br>` +
        `${starsText(run.stars)} &nbsp; Skor: <b>${run.score}</b><br>` +
        `<span>${run.message}</span><br>` +
        `<small>Bangun lagi dan perbaiki — atau coba tantangan lain!</small>`;
      // Panel sukses bertahan 8 detik supaya sempat dibaca & di-screenshot.
      this._resultTimer = setTimeout(() => this.hideResult(), 8000);
    } else if (run.state === 'failed') {
      this.resultEl.className = 'result show fail';
      this.resultEl.innerHTML =
        `<b>💥 ${run.challenge.name} gagal</b><br><span>${run.message}</span>`;
    } else {
      this.resultEl.className = 'result';
      this.resultEl.innerHTML = '';
    }
  }

  hideResult() {
    this.resultEl.className = 'result';
    this.resultEl.innerHTML = '';
  }
}
