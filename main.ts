// main.ts — menyerahkan entri RUNTUH! ke make.fun.
// Menyalin game/ dan screenshots/ dari repo ke /output (atau
// $MAKEFUN_OUTPUT_DIR di luar grader) lalu menulis /output/dossier.json
// dengan buildDossier dari vendor/makefun-game.ts. Node 22, stdlib saja.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function copyTree(src: string, dest: string): void {
  if (!existsSync(src)) throw new Error(`main.ts: ${src}: no such directory`);
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true, dereference: true });
}

function main(): void {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  copyTree(join(repoRoot, 'game'), join(outDir, 'game'));
  copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
  // Dossier ditulis dari /output (bukan dari repo) supaya isinya persis
  // sama dengan yang diserahkan ke grader.
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${outDir} (dossier ${dossier.length} bytes)`);}

main();
