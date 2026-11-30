// Token Launch Radar — entry program (Node 22, standard library only).
//
// Run it the way the grader does:
//   node main.ts --input <snapshot.json|dir> --output <dir>
// or with MAKEFUN_OUTPUT_DIR set and the sealed snapshot mounted at /input.
//
// What it does, in order:
//   1. reads the sealed DefiLlama snapshot (read-only; it never changes),
//   2. builds the radar-2 board (lib/model.ts): the whole official watchlist
//      plus the radar's own finds beyond it, filtered by the full rules,
//   3. refuses to write anything if the board fails the gate's own shape,
//   4. writes board.json and data.js, copies dashboard/ and screenshots/
//      alongside them, and finally writes dossier.json — the summary the
//      judge reads — with the vendored make.fun library, from the finished
//      output directory, so the scorer's rebuild matches byte for byte.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildBoard, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The dossier's caps, as the gate states them: text is trimmed to shape,
 *  screenshots and the dashboard are refused past their limits. */
const DOSSIER_TEXT_MAX_BYTES = 65_536;
const DOSSIER_SCREENSHOTS = { max: 4, max_bytes: 524_288 };
const DOSSIER_DASHBOARD = { max_files: 400, max_bytes: 4_194_304 };

/** Screenshot file names: letters, digits and . _ -, 1 to 128 characters. */
const SCREENSHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Read `--name value` or `--name=value` from argv, else the fallback. */
function arg(name: string, fallback: string): string {
  const args = process.argv.slice(2);
  const at = args.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < args.length) return args[at + 1]!;
  const inline = args.find((a) => a.startsWith(`--${name}=`));
  return inline === undefined ? fallback : inline.slice(name.length + 3);
}

function fail(message: string): never {
  process.stderr.write(`token radar: ${message}\n`);
  process.exit(1);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  fail(`no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input`);
}
const outDir = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { rows } = buildBoard(snapshot);
const issue = boardIssue(rows, snapshot);
if (issue !== null) fail(`the model wrote a board the gate refuses: ${issue}`);
const radar = buildRadar(snapshot);

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows }, null, 1)}\n`);
writeFileSync(join(outDir, 'data.js'), dataScript(radar));

/** Copy a directory's regular files into the output, skipping dotfiles. */
function copyInto(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

const dashboardFiles = copyInto(join(here, 'dashboard'), join(outDir, 'dashboard'));
if (dashboardFiles.length === 0) fail('dashboard/ is empty: the page is part of the entry');

const shots = copyInto(join(here, 'screenshots'), join(outDir, 'screenshots'));
if (shots.length < 3) {
  fail(`screenshots/ holds ${shots.length}: hand in 3 — the board, a protocol's detail view and a filtered view`);
}
for (const name of shots) {
  if (!SCREENSHOT_NAME.test(name)) fail(`screenshots/${name}: not a name the dossier accepts`);
}

// The dossier goes last: it is built from the finished output directory.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: DOSSIER_TEXT_MAX_BYTES,
    screenshots: DOSSIER_SCREENSHOTS,
    dashboard: DOSSIER_DASHBOARD,
  }),
);

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ` +
    `${rows.length} rows scored (${radar.early_size} beyond the watchlist, ${radar.excluded_size} excluded by the full rules, ` +
    `${radar.live_size} live set aside)\n` +
    `token radar: wrote board.json, data.js, dashboard/ (${dashboardFiles.length} files), ` +
    `screenshots/ (${shots.length} images) and dossier.json to ${outDir}\n`,
);
