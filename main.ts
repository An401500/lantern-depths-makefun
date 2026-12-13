// Lantern Depths, handed in.
//
// The grader runs this file with Node: it copies the playable game (game/,
// plain static files a desktop browser opens offline) and the screenshots
// (screenshots/) into the output directory, then writes dossier.json there
// using buildDossier from the vendored make.fun library. The dossier is the
// summary of the game and its pictures that the judge reads, so if the
// library refuses it, this program fails loudly instead of handing in a
// broken entry.
//
// Run it locally the same way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces; buildDossier refuses anything beyond them,
// so a refusal here is the grader's refusal, readable before submitting.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTree(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const inner = countTree(path);
      files += inner.files;
      bytes += inner.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

// Fail before copying anything if the screenshots are not hand-in ready:
// the gate wants 3 or 4 images, each at most 256 KiB.
const shotDir = join(repoRoot, 'screenshots');
const shotNames = existsSync(shotDir)
  ? readdirSync(shotDir).filter((name) => !name.startsWith('.') && /\.(png|jpe?g)$/i.test(name))
  : [];
if (shotNames.length < 3 || shotNames.length > 4) {
  console.error(`main.ts: screenshots/ holds ${shotNames.length} images, the gate wants 3 or 4`);
  process.exit(1);
}
for (const name of shotNames) {
  const bytes = statSync(join(shotDir, name)).size;
  if (bytes > 262144) {
    console.error(`main.ts: screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
    process.exit(1);
  }
}

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const game = countTree(join(outputDir, 'game'));
  const shots = readdirSync(join(outputDir, 'screenshots')).filter((name) => !name.startsWith('.')).length;
  console.log(
    `main.ts: handed in Lantern Depths — ${game.files} game files (${game.bytes} bytes), ` +
      `${shots} screenshots, dossier.json ${dossier.length} bytes`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: the dossier was refused, so nothing was handed in: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
