// Dawnhold Terraces, hand-in program (Node 22, standard library only).
//
// The game itself is the static tree in game/: game/index.html plus ES modules under game/src/,
// no library, no bundler, no network request. This program copies game/ and screenshots/ to the
// output directory and writes dossier.json with the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// /output is the default when MAKEFUN_OUTPUT_DIR is unset, which is where the grader reads.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps. text_max_bytes shapes the dossier; the rest refuse an entry the scorer
// would refuse itself: at most four screenshots of 256 KiB, at most 993 entries in game/ and
// 48 MiB of game files, and no path under game/ longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
// The build directory is rebuilt, never merged: a screenshot deleted from the entry must
// not linger in the output and fail the dossier's own four-image cap.
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal. Local runs are the only place to read them, so
  // walk the same tree here and print every reason it would give.
  const reasons = audit(out, caps);
  console.error(`main.ts: no dossier.json written. buildDossier refuses this entry:`);
  for (const line of reasons.length > 0 ? reasons : [err.message]) console.error(`  ${line}`);
  console.error(`  (buildDossier stopped at: ${err.message})`);
  process.exitCode = 1;
}

/** Every cap this entry breaks, in the order the scorer reads them. */
function audit(dir: string, limits: DossierCaps): string[] {
  const bad: string[] = [];
  const tree = join(dir, 'game');
  const size = (path: string): number => statSync(path).size;

  if (!existsSync(tree) || !lstatSync(tree).isDirectory()) {
    bad.push('game/ is missing: it holds the static game, index.html at its root');
  } else {
    const stack: { abs: string; rel: string }[] = [{ abs: tree, rel: '' }];
    let entries = 0;
    let bytes = 0;
    let hasIndex = false;
    while (stack.length > 0) {
      const { abs, rel } = stack.pop()!;
      for (const entry of readdirSync(abs)) {
        const path = rel === '' ? entry : `${rel}/${entry}`;
        const full = join(abs, entry);
        entries += 1;
        if (Buffer.byteLength(path) > limits.game_path_max_bytes!) {
          bad.push(`game/${path} is over 1000 bytes of path`);
        }
        if (entry.startsWith('.') && rel === '') bad.push(`game/${path} is a dotfile`);
        if (lstatSync(full).isDirectory()) stack.push({ abs: full, rel: path });
        else {
          bytes += size(full);
          if (path === 'index.html') hasIndex = true;
        }
      }
    }
    if (!hasIndex) bad.push('game/index.html is missing: that is the page a browser opens');
    else if (size(join(tree, 'index.html')) > INDEX_HTML_MAX_BYTES) bad.push('game/index.html is too large');
    if (entries > limits.game_max_files!) bad.push(`game/ holds ${entries} entries, over ${limits.game_max_files}`);
    if (bytes > limits.game_max_bytes!) bad.push(`game/ holds ${bytes} bytes, over ${limits.game_max_bytes}`);
  }

  const shotsDir = join(dir, 'screenshots');
  const shotCap = Math.min(limits.screenshots?.max ?? 4, DOSSIER_MAX_IMAGES);
  const byteCap = Math.min(limits.screenshots?.max_bytes ?? 262144, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    bad.push('screenshots/ is missing: it holds three or four images, the first by name the cover');
    return bad;
  }
  const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  if (shots.length === 0) bad.push('screenshots/ is empty');
  if (shots.length > shotCap) bad.push(`screenshots/ holds ${shots.length} images, over ${shotCap}: ${shots.join(', ')}`);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (size(path) > byteCap) bad.push(`screenshots/${name} is over 256 KiB`);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      bad.push(`screenshots/${name} has a name that is not letters, digits, . _ -`);
    }
    const head = Buffer.alloc(3);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 3, 0);
    } finally {
      closeSync(fd);
    }
    const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
    const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!png && !jpeg) bad.push(`screenshots/${name} is neither PNG nor JPEG`);
  }
  return bad;
}
