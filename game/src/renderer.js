// renderer.js — semua gambar digambar dengan kode di canvas.
// Langit, bukit, tebing, tekstur kayu/batu/tali, debu benturan, dan guncangan
// layar saat bangunan runtuh. Tidak ada gambar atau font dari luar.
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;
    this.shake = 0;
    this.dust = []; // {x,y,vx,vy,life,size,color}
    this.clouds = [
      { x: 120, y: 70, s: 1.2 }, { x: 480, y: 45, s: 0.9 },
      { x: 820, y: 90, s: 1.4 }, { x: 1120, y: 55, s: 0.8 },
    ];
    this.flash = 0; // kilat putih saat sukses
  }

  addShake(amount) { this.shake = Math.min(18, this.shake + amount); }

  spawnDust(x, y, n, color = '#c9b18a') {
    for (let i = 0; i < n; i++) {
      this.dust.push({
        x, y,
        vx: (Math.random() - 0.5) * 4, vy: -Math.random() * 3 - 0.5,
        life: 1, size: 2 + Math.random() * 4, color,
      });
    }
  }

  /** Gambar satu frame penuh. */
  draw(state) {
    const ctx = this.ctx;
    const W = this.width, H = this.height;
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.88;
    } else this.shake = 0;

    this.drawSky(ctx, W, H, state);
    this.drawGround(ctx, state);
    this.drawHeightLine(ctx, state);
    this.drawLaunchRamp(ctx, state);
    for (const part of state.parts) this.drawPart(ctx, part);
    this.drawGhost(ctx, state);
    this.drawDust(ctx);
    ctx.restore();

    if (this.flash > 0.01) {
      ctx.fillStyle = `rgba(255, 240, 160, ${this.flash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
      this.flash *= 0.9;
    }
  }

  drawSky(ctx, W, H, state) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#8ec9ee');
    sky.addColorStop(0.55, '#cfe8f7');
    sky.addColorStop(1, '#f7e8c9');
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // matahari
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(1130, 80, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,217,77,0.35)';
    ctx.beginPath(); ctx.arc(1130, 80, 52, 0, Math.PI * 2); ctx.fill();
    // awan bergerak pelan
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const c of this.clouds) {
      const x = ((c.x + state.time * 6) % (W + 200)) - 100;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 46 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 28 * c.s, c.y + 4, 32 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 30 * c.s, c.y + 5, 28 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // bukit jauh
    ctx.fillStyle = '#a8c98a';
    ctx.beginPath();
    ctx.moveTo(-20, 560);
    ctx.quadraticCurveTo(200, 470, 420, 545);
    ctx.quadraticCurveTo(640, 610, 900, 540);
    ctx.quadraticCurveTo(1100, 490, 1300, 555);
    ctx.lineTo(1300, 740); ctx.lineTo(-20, 740); ctx.closePath(); ctx.fill();
  }

  drawGround(ctx, state) {
    // Dua tebing + jurang di tengah (x 560..760), lantai bawah jurang.
    ctx.fillStyle = '#7a5a38';
    ctx.fillRect(0, 560, 560, 160);
    ctx.fillRect(760, 560, 520, 160);
    ctx.fillStyle = '#5d4429';
    ctx.fillRect(560, 640, 200, 80); // dasar jurang
    // rumput
    ctx.fillStyle = '#5da244';
    ctx.fillRect(0, 560, 560, 14);
    ctx.fillRect(760, 560, 520, 14);
    ctx.fillStyle = '#4c8a37';
    for (let x = 0; x < 1280; x += 26) {
      ctx.fillRect(x, 574, 4, 7);
      if (x > 760 || x < 560) ctx.fillRect(x + 12, 574, 3, 5);
    }
    // tekstur batu tebing
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 26; i++) {
      const x = (i * 53) % 1280;
      if (x > 550 && x < 770) continue;
      ctx.fillRect(x, 596 + (i % 4) * 22, 26, 5);
    }
    // label jurang
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('J U R A N G', 660, 700);
    ctx.textAlign = 'left';
  }

  drawHeightLine(ctx, state) {
    if (state.challengeId !== 'menara') return;
    const y = 260;
    ctx.strokeStyle = '#e23b3b';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(1240, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e23b3b';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('▲ GARIS MENARA — bangun sampai sini!', 46, y - 10);
  }

  drawLaunchRamp(ctx, state) {
    if (state.challengeId !== 'peluncur') return;
    // Tanjakan menurun kiri-atas ke kanan-bawah + penggaris jarak.
    ctx.fillStyle = '#8a6d4b';
    ctx.beginPath();
    ctx.moveTo(60, 560); ctx.lineTo(60, 470); ctx.lineTo(300, 560); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5da244';
    ctx.beginPath();
    ctx.moveTo(60, 470); ctx.lineTo(300, 560); ctx.lineTo(300, 548); ctx.lineTo(72, 470); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    for (let d = 200; d <= 1000; d += 200) {
      const x = 150 + d;
      ctx.fillRect(x, 556, 2, 12);
      ctx.fillText(`${d}`, x - 12, 586);
    }
    ctx.fillText('jarak (px)', 1060, 586);
  }

  drawPart(ctx, part) {
    const ps = part.particles;
    switch (part.draw) {
      case 'beam': {
        // Balok memerah saat tegang — peringatan visual sebelum putus.
        const strain = Math.max(0, ...part.constraints.map((c) => c.strain));
        this.drawBeam(ctx, ps, part.broken, strain);
        break;
      }
      case 'plank': this.drawQuad(ctx, ps, '#b07a3e', '#8a5c28', part.broken); break;
      case 'block': this.drawQuad(ctx, ps, '#9aa0a8', '#6e747c', part.broken); break;
      case 'weight': this.drawQuad(ctx, ps, '#4a4f57', '#2c3036', part.broken); break;
      case 'wheel': this.drawWheel(ctx, ps[0]); break;
      case 'rope': this.drawRope(ctx, ps); break;
      case 'ball': this.drawBall(ctx, ps[0]); break;
    }
  }

  /** Balok digambar sebagai garis tebal mengikuti semua partikelnya. */
  drawBeam(ctx, ps, broken, strain = 0) {
    if (ps.length < 2) return;
    // Makin tegang makin merah: 0 = kayu, 1 = hampir putus.
    const hot = Math.min(1, strain / 0.28);
    const fill = broken ? '#c98a4b' : (hot > 0.25 ? `rgb(${160 + Math.round(80 * hot)}, ${106 - Math.round(50 * hot)}, 46)` : '#a06a2e');
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = fill;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.stroke();
    // serat kayu di tengah
    ctx.strokeStyle = '#7d5222';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.stroke();
    // paku di ujung
    ctx.fillStyle = '#3d3d3d';
    for (const p of [ps[0], ps[ps.length - 1]]) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawQuad(ctx, ps, fill, edge, broken) {
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke();
    // tekstur: garis silang halus
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y); ctx.lineTo(ps[2].x, ps[2].y);
    ctx.moveTo(ps[1].x, ps[1].y); ctx.lineTo(ps[3].x, ps[3].y);
    ctx.stroke();
    if (broken) {
      ctx.strokeStyle = 'rgba(220,40,40,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ps[0].x, ps[0].y); ctx.lineTo(ps[2].x, ps[2].y);
      ctx.stroke();
    }
  }

  drawWheel(ctx, p) {
    ctx.fillStyle = '#33383f';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e23b3b';
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
    // jari-jari berputar mengikuti gerak
    const rot = (p.x * 0.05) % (Math.PI * 2);
    ctx.strokeStyle = '#33383f';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = rot + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (p.r - 8), p.y + Math.sin(a) * (p.r - 8));
      ctx.stroke();
    }
  }

  drawRope(ctx, ps) {
    ctx.strokeStyle = '#d8c08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) {
      const mx = (ps[i - 1].x + ps[i].x) / 2;
      const my = (ps[i - 1].y + ps[i].y) / 2;
      ctx.quadraticCurveTo(ps[i - 1].x, ps[i - 1].y, mx, my);
    }
    ctx.lineTo(ps[ps.length - 1].x, ps[ps.length - 1].y);
    ctx.stroke();
  }

  drawBall(ctx, p) {
    const g = ctx.createRadialGradient(p.x - 8, p.y - 9, 3, p.x, p.y, p.r);
    g.addColorStop(0, '#b9bec6');
    g.addColorStop(0.6, '#7d838d');
    g.addColorStop(1, '#565b63');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // retakan batu
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x - 12, p.y - 4); ctx.lineTo(p.x - 2, p.y + 6); ctx.lineTo(p.x + 8, p.y + 2);
    ctx.stroke();
  }

  drawGhost(ctx, state) {
    const g = state.ghost;
    if (!g) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([6, 5]);
    if (g.kind === 'drag') {
      ctx.strokeStyle = '#1d6fd1';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(g.x1, g.y1); ctx.lineTo(g.x2, g.y2); ctx.stroke();
      ctx.fillStyle = '#1d6fd1';
      ctx.beginPath(); ctx.arc(g.x1, g.y1, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(g.x2, g.y2, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#1d6fd1';
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r || 14, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawDust(ctx) {
    for (const d of this.dust) {
      ctx.globalAlpha = Math.max(0, d.life);
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.size * d.life + 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.dust = this.dust.filter((d) => {
      d.x += d.vx; d.y += d.vy; d.vy += 0.08; d.life -= 0.03;
      return d.life > 0;
    });
  }
}
