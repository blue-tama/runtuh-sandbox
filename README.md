# RUNTUH! — Bengkel Fisika Nusantara

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/blue-tama/runtuh-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/blue-tama/runtuh-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Bounty: https://make.fun/bounty/best-physics-sandbox-game-20261129-0300

Game fisika sandbox 2D orisinal: bangun jembatan, menara, dan mesin dari
balok, papan, blok batu, roda, tali, bola batu, dan beban besi — lalu tekan
Spasi dan lihat apakah bangunanmu bertahan… atau runtuh. Mesin fisika
verlet ditulis dari nol (tanpa engine luar); balok kayu bisa putus kalau
bebannya terlalu berat.

## Cara main

- Pilih alat di toolbar (tombol 1–7), atau Pindah / Hapus.
- **Balok & Tali:** klik-seret dua titik. **Bagian lain:** klik untuk menaruh.
- **Spasi:** Main / Jeda. **R:** putar papan. **U:** urungkan. **G:** gravitasi
  (Bulan / Bumi / Berat). **W:** angin. Klik kanan: hapus bagian.
- Seret bagian yang sudah ada untuk memindahkannya (mode Bangun).

## Tantangan

1. **Jembatan Batu** — jembatani jurang, biarkan bola batu menggelinding
   sampai ke tebing kanan.
2. **Menara Langit** — bangun menara sampai garis merah dan bertahan 3 detik.
3. **Peluncur Jauh** — luncurkan bola sejauh mungkin dari landasan kiri.

Setiap tantangan memberi bintang (★☆☆ sampai ★★★) dan skor, jadi bangunan
bisa dipecah lalu diperbaiki.

## Menjalankan lokal

Sajikan folder `game/` dengan server statis apa pun, misal
`python3 -m http.server` dari dalam `game/`, lalu buka
`http://localhost:8000` di desktop Chrome. Tanpa build step, tanpa
network request.

## Struktur kode

- `game/src/physics.js` — mesin verlet: partikel, constraint, tumbukan
- `game/src/parts.js` — definisi & perakit bagian bangunan
- `game/src/renderer.js` — gambar canvas, debu, guncangan layar
- `game/src/input.js` — mouse & keyboard
- `game/src/challenges.js` — tiga tantangan + penilaian bintang
- `game/src/audio.js` — bunyi WebAudio yang disintesis di kode
- `game/src/ui.js` — toolbar, kartu tantangan, panel status
- `game/src/main.js` — orkestrator & loop game

Semua gambar digambar dengan kode dan semua bunyi disintesis WebAudio —
tanpa aset dari luar, tanpa network request. Buka `game/index.html` di
desktop Chrome dan langsung main.
