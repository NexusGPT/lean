// A file's text is compiled as the file has it (the lead, design/hs-meta-node.md): the loader's rewrite of a script's
// `import.meta` is a transform of the tree (exec/run.mjs metaMarks), so the positions the search's probes take from the
// file hold in the text the compiler parsed, whatever the length of the file's path.
//   The pair esm_extension_emit (a loop bound `<` to `<=` after a line reading import.meta.url) under folders whose
//   path is 61, 62 and 63 characters long: each a WITNESS. With the text rewrite (LEAN_BREAK=meta-as-node) the
//   62-character folder gives ASK: a value probe marks the loop's own declaration and the side fails to load.
//
//   node tests/hs-meta-node.mjs              the checks, then the break (it must turn its check red)
//   node tests/hs-meta-node.mjs --break meta-as-node   the mechanism removed: its check is red, exit 1 (as it must be)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.join(here, '..');
const pair = path.join(here, 'pairs', 'esm_extension_emit');
const base = fs.realpathSync('/tmp');
const LENGTHS = [61, 62, 63], UNLUCKY = 62; // the folder's path, in characters: 62 is where the text rewrite's shift met the loop's declaration
if (base.length + 12 > LENGTHS[0]) { console.error(`hs-meta-node: ${base} is too long a base for a ${LENGTHS[0]}-character folder`); process.exit(2); }
const made = [];
function folder(n) {
  const head = path.join(base, `hs-meta-node-${process.pid}-`);
  const dir = head + 'x'.repeat(n - head.length);
  if (dir.length !== n) throw new Error(`folder of ${dir.length} characters, not ${n}`);
  if (!made.includes(dir)) { fs.mkdirSync(dir); made.push(dir); } // the break's run reads the same folders
  for (const f of ['parent.mts', 'candidate.mts']) fs.copyFileSync(path.join(pair, f), path.join(dir, f));
  return dir;
}
function verdict(dir, breaks) {
  const out = path.join(dir, 'out.json');
  const env = { ...process.env }; if (breaks.length) env.LEAN_BREAK = breaks.join(','); else delete env.LEAN_BREAK;
  spawnSync(process.execPath, [path.join(lean, 'check.mjs'), '--parent', path.join(dir, 'parent.mts'), '--candidate', path.join(dir, 'candidate.mts'), '--unit', 'lastBelow', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 600000 });
  let r = null; try { r = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none written */ }
  fs.rmSync(out, { force: true });
  return { verdict: r?.verdict ?? null, laneB: String(r?.certificate?.lanes?.B?.reason ?? '').slice(0, 120) };
}
function checks(breaks) {
  return LENGTHS.map((n) => { const dir = folder(n), v = verdict(dir, breaks); return { check: `folder of ${n} characters`, n, ok: v.verdict === 'WITNESS', detail: `${v.verdict}${v.laneB ? ` (${v.laneB})` : ''}` }; });
}
const i = process.argv.indexOf('--break'), only = i >= 0 ? process.argv[i + 1] : null;
let failed = false;
try {
  if (only) {
    if (only !== 'meta-as-node') { console.error('--break: meta-as-node'); process.exit(2); }
    const red = checks([only]).filter((r) => !r.ok);
    for (const r of red) console.log(`red: ${r.check}: ${r.detail}`);
    console.log(`--break ${only}: ${red.length} check(s) red`);
    process.exitCode = red.length ? 1 : 0;
  } else {
    const green = checks([]);
    for (const r of green) if (!r.ok) { failed = true; console.log(`FAIL ${r.check}: ${r.detail}`); }
    const red = checks(['meta-as-node']).filter((r) => !r.ok);
    if (!red.some((r) => r.n === UNLUCKY)) { failed = true; console.log(`FAIL --break meta-as-node: the ${UNLUCKY}-character folder is not red (${JSON.stringify(red.map((r) => r.n))})`); }
    console.log(`hs-meta-node: ${green.filter((r) => r.ok).length}/${green.length}; --break meta-as-node ${red.map((r) => r.n).join(',') || 'none'} red${failed ? ' — FAILED' : ''}`);
    process.exitCode = failed ? 1 : 0;
  }
} finally { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); }
