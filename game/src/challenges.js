// challenges.js — tiga kartu tantangan + penilaian bintang.
// Setiap tantangan punya: syarat mulai, cara mengecek sukses selama Play,
// dan skor supaya bangunan bisa dipecah lalu diperbaiki.
export const CHALLENGES = [
  {
    id: 'jembatan',
    name: 'Jembatan Batu',
    goal: 'Jembatani jurang, lalu biarkan bola batu menggelinding sampai ke tebing kanan.',
    hint: 'Pakai balok segitiga — segitiga tidak goyang. Tekan Spasi untuk Play.',
    target: 'bola sampai x > 1010 tanpa jatuh',
  },
  {
    id: 'menara',
    name: 'Menara Langit',
    goal: 'Bangun menara yang puncaknya menyentuh garis merah, lalu bertahan 3 detik.',
    hint: 'Blok batu di bawah, balok menyilang di atas. Lebar kaki = stabil.',
    target: 'puncak di atas garis y=260, bertahan 3 detik',
  },
  {
    id: 'peluncur',
    name: 'Peluncur Jauh',
    goal: 'Luncurkan bola sejauh mungkin dari landasan kiri. Jarak terjauh dicatat!',
    hint: 'Bangun tanjakan curam + roda pendorong, atau ketapel tali.',
    target: 'jarak horizontal bola dari titik luncur',
  },
];

/** Status satu tantangan selama satu ronde Play. */
export class ChallengeRun {
  constructor(challenge) {
    this.challenge = challenge;
    this.state = 'idle'; // idle | running | success | failed
    this.message = '';
    this.stars = 0;
    this.score = 0;
    this.best = 0;
    this.holdTimer = 0;
    this.launcherBall = null;
    this.startX = 0;
    this.maxDistance = 0;
    this.elapsed = 0;
  }

  reset() {
    this.state = 'idle';
    this.message = '';
    this.stars = 0;
    this.score = 0;
    this.holdTimer = 0;
    this.maxDistance = 0;
    this.elapsed = 0;
  }

  /** Dipanggil saat Play ditekan: siapkan bola tantangan bila perlu. */
  begin(world, parts) {
    this.reset();
    this.state = 'running';
    if (this.challenge.id === 'jembatan') {
      // Bola tantangan meluncur dari atas tanjakan kiri (x=120), menggelinding
      // ke kanan menuju jurang. Titik spawn jauh dari bangunan seed.
      const { buildBoulder } = ChallengeRun._builders;
      const ball = buildBoulder(world, 120, 430);
      parts.push(ball);
      this.launcherBall = ball;
      // Dorongan awal ke kanan supaya bola langsung menggelinding.
      const bp = ball.particles[0];
      bp.px = bp.x - 8;
      this.message = 'Bola menggelinding… tahan jembatanmu!';
    }
    if (this.challenge.id === 'peluncur') {
      const { buildBoulder } = ChallengeRun._builders;
      // Bola jatuh ke puncak tanjakan lalu meluncur ke kanan.
      const ball = buildBoulder(world, 150, 450);
      parts.push(ball);
      this.launcherBall = ball;
      this.startX = 150;
      const bp = ball.particles[0];
      bp.px = bp.x - 1;
      this.message = 'Bola meluncur! Ukur jaraknya…';
    }
    if (this.challenge.id === 'menara') {
      this.message = 'Menara diuji… bertahanlah!';
    }
  }

  /** Dipanggil tiap frame saat Play; kembalikan true kalau baru saja sukses/gagal. */
  update(dt, world, parts) {
    if (this.state !== 'running') return false;
    this.elapsed += dt;
    const ch = this.challenge.id;

    if (ch === 'jembatan' && this.launcherBall) {
      const b = this.launcherBall.particles[0];
      if (b.y > 640) return this.fail('Bola jatuh ke jurang! Perkuat tengah jembatan.');
      if (b.x > 1010 && b.y < 560) {
        return this.succeed('Bola sampai di tebing kanan!', 3, 1000 + Math.max(0, 600 - Math.round(this.elapsed * 10)));
      }
      if (this.elapsed > 20) return this.fail('Bola macet di tengah jalan. Ratakan jembatanmu.');
    }

    if (ch === 'menara') {
      const top = world.topY();
      const lineY = 260;
      if (top !== null && top < lineY) {
        this.holdTimer += dt;
        this.message = `Puncak menyentuh garis! Bertahan ${Math.max(0, 3 - this.holdTimer).toFixed(1)} dtk…`;
        if (this.holdTimer >= 3) {
          const height = Math.round(560 - top);
          const stars = height > 420 ? 3 : height > 360 ? 2 : 1;
          return this.succeed(`Menara setinggi ${height} px bertahan!`, stars, 400 + height);
        }
      } else {
        this.holdTimer = 0;
        this.message = 'Menara belum menyentuh garis merah…';
      }
      if (this.elapsed > 25) return this.fail('Waktu habis — menara belum bertahan 3 detik.');
    }

    if (ch === 'peluncur' && this.launcherBall) {
      const b = this.launcherBall.particles[0];
      const d = Math.max(0, Math.round(b.x - this.startX));
      this.maxDistance = Math.max(this.maxDistance, d);
      this.message = `Jarak: ${this.maxDistance} px — rekor: ${this.best} px`;
      const settled = Math.abs(b.vx) < 0.4 && Math.abs(b.vy) < 0.4 && b.y > 500;
      if ((settled && this.elapsed > 2) || this.elapsed > 15) {
        const d2 = this.maxDistance;
        const stars = d2 >= 700 ? 3 : d2 >= 450 ? 2 : d2 >= 200 ? 1 : 0;
        if (d2 < 120) return this.fail(`Cuma ${d2} px. Bikin tanjakan lebih curam!`);
        return this.succeed(`Bola meluncur ${d2} px!`, stars, d2 * 2);
      }
    }
    return false;
  }

  succeed(message, stars, score) {
    this.state = 'success';
    this.message = message;
    this.stars = stars;
    this.score = score;
    if (this.challenge.id === 'peluncur') this.best = Math.max(this.best, this.maxDistance);
    else this.best = Math.max(this.best, score);
    return true;
  }

  fail(message) {
    this.state = 'failed';
    this.message = message;
    this.stars = 0;
    return true;
  }
}

// Builder bola disuntik dari main.js supaya modul ini tidak impor parts.js
// (menghindari lingkaran impor). Diisi sekali saat start.
ChallengeRun._builders = { buildBoulder: null };
export function injectBuilders(builders) { ChallengeRun._builders = builders; }

/** Bintang sebagai teks: ★★★ / ★★☆ / ★☆☆ / ☆☆☆ */
export function starsText(n) {
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}
