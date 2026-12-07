// Lantern Bay Cup: the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder — plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request) — and this program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(out, caps));
  // A successful hand-in says what it wrote, so a local run shows the
  // entry's shape at a glance instead of staying silent.
  const dossierBytes = lstatSync(dossierPath).size;
  const shots = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.')).length
    : 0;
  console.log(`dossier.json: ${dossierBytes.toLocaleString('en-US')} bytes, ${shots} screenshot${shots === 1 ? '' : 's'} (first by name is the cover)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the copied tree, one line each,
 * where buildDossier itself stops at the first: a cap with the path over it,
 * or another rule a file breaks. It reads only directory listings, file
 * sizes and each screenshot's first 8 bytes.
 */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');

  const walk = (path: string, rel: string): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    let entries;
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${rel} cannot be read`);
      return { files, bytes };
    }
    for (const entry of entries) {
      const child = join(path, entry.name);
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(childRel) > (caps.game_path_max_bytes ?? 1000)) {
        found.push(`dossier cap: game/${childRel} is a path of ${n(Buffer.byteLength(childRel))} bytes`);
      }
      if (entry.isDirectory()) {
        files += 1;
        const sub = walk(child, childRel);
        files += sub.files;
        bytes += sub.bytes;
      } else if (entry.isFile()) {
        files += 1;
        bytes += lstatSync(child).size;
      } else {
        found.push(`dossier: game/${childRel} is a symbolic link or special file`);
      }
    }
    return { files, bytes };
  };

  let gameFiles = { files: 0, bytes: 0 };
  try {
    if (!lstatSync(gameDir).isDirectory()) found.push('dossier: game/ is missing or not a directory');
    else gameFiles = walk(gameDir, '');
  } catch {
    found.push('dossier: game/ is missing or not a directory');
  }
  if (gameFiles.files > (caps.game_max_files ?? 993)) {
    found.push(`dossier cap: game/ has ${n(gameFiles.files)} files and directories (max ${n(caps.game_max_files ?? 993)})`);
  }
  if (gameFiles.bytes > (caps.game_max_bytes ?? 50331648)) {
    found.push(`dossier cap: game/'s files come to ${n(gameFiles.bytes)} bytes (max ${n(caps.game_max_bytes ?? 50331648)})`);
  }
  const indexPath = join(gameDir, 'index.html');
  try {
    const size = lstatSync(indexPath).size;
    if (size > 1048576) found.push(`dossier cap: game/index.html is ${n(size)} bytes (max 1,048,576)`);
  } catch {
    found.push('dossier: game/index.html is missing');
  }

  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)})`);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const shotPath = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(shotPath).size;
    if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
    const head = readFileSync(shotPath).subarray(0, 8);
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
