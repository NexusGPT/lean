#!/usr/bin/env node
// (lane m-world-restate-built, design/built-handover.md) lean's half of the built hand-over, on made-up handed folders (no
// checker needed). A snapshot holds a workspace (pnpm-workspace.yaml) with a member `w` whose manifest entry is
// dist/index.js (absent: an unbuilt member) and an app importing it. The checker's folders, read-only:
//   1 no folder given: handOver returns null (today's behaviour)
//   2 the member's built entry is copied into the snapshot, from the candidate's folder
//   3 the real graph's resolver (exec/real-code.mjs realCodeOf) reaches w's built file after the hand-over, its source before
//   4 the sides' builds differ: the member is named (parentDiffers), never the parent's file taken for the candidate's
//   5 the sides' builds are the same bytes: nothing named (the copy is the parent's output too)
//   6 no built.done within the bound: the attempt runs without the built output, and the words say so
//   7 nothing is written into the handed folders (read-only; their files and bytes unchanged)
//   8 a member whose build did not exit 0 is not copied; a path outside its member's folder is refused
//   9 no link is followed: dist/leak, a link to a stand-in file outside the handed folder, and dist/up, a link to a folder
//     outside it, never bring their content into the snapshot, and the refusals name them
//   node tests/built-handover.mjs            every check passes
//   node tests/built-handover.mjs --break    LEAN_BREAK=built-handover: red, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'built-handover'].filter(Boolean).join(',');
const { handOver } = await import(path.join(here, '..', 'exec', 'built-handover.mjs'));
const { realCodeOf } = await import(path.join(here, '..', 'exec', 'real-code.mjs'));
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'built-handover-')));
const w = (root, rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };
const listing = (dir) => { const out = []; const walk = (d) => { for (const n of fs.readdirSync(d).sort()) { const p = path.join(d, n); if (fs.lstatSync(p).isSymbolicLink()) { out.push(path.relative(dir, p) + ' -> ' + fs.readlinkSync(p)); continue; } if (fs.statSync(p).isDirectory()) walk(p); else out.push(path.relative(dir, p) + ' ' + crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')); } }; walk(dir); return out.join('\n'); };
const chmodAll = (dir, mode) => { const walk = (d) => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); const st = fs.lstatSync(p); if (st.isSymbolicLink()) continue; if (st.isDirectory()) walk(p); else fs.chmodSync(p, mode & 0o666); } fs.chmodSync(d, mode); }; walk(dir); };
const snapshot = (name) => {
  const s = path.join(top, name);
  w(s, 'package.json', JSON.stringify({ name: 'root', private: true }));
  w(s, 'pnpm-workspace.yaml', "packages:\n  - 'packages/*'\n");
  w(s, 'packages/w/package.json', JSON.stringify({ name: 'w', version: '1.0.0', main: 'dist/index.js' }));
  w(s, 'packages/w/src/index.ts', 'export const from = "source";\n');
  w(s, 'packages/app/package.json', JSON.stringify({ name: 'app', version: '1.0.0', dependencies: { w: 'workspace:*' } }));
  return { s, app: w(s, 'packages/app/src/x.ts', "import { from } from 'w';\nexport const y = from;\n") };
};
const handed = (name, text, { done = true, exit = 0, extra = null, links = false } = {}) => {
  const d = path.join(top, name);
  w(d, 'packages/w/dist/index.js', text);
  if (links) { const out = w(top, 'outside/secret.txt', 'STAND-IN SECRET\n'); fs.symlinkSync(out, path.join(d, 'packages/w/dist/leak')); fs.symlinkSync(path.dirname(out), path.join(d, 'packages/w/dist/up')); }
  const members = [{ name: 'w', folder: 'packages/w', wrote: ['packages/w/dist'], cmd: ['pnpm', 'run', 'build'], exit }];
  if (extra) members.push(extra);
  w(d, 'built.json', JSON.stringify({ members }));
  if (done) w(d, 'built.done', '');
  chmodAll(d, 0o555);
  return d;
};
try {
  // 1
  ok((await handOver({ filesRoot: path.join(top, 'none') })) === null, '1 no folder given: no hand-over (null)');
  // 2-4, 7
  const A = snapshot('snapA');
  const before = realCodeOf('w', A.app, { reading: null });
  const par = handed('builtA-parent', 'exports.from = "parent build";\n'), cand = handed('builtA-candidate', 'exports.from = "candidate build";\n');
  const lp = listing(par), lc = listing(cand);
  const h = await handOver({ builtParent: par, builtCandidate: cand, filesRoot: A.s, seconds: 5 });
  const built = path.join(A.s, 'packages/w/dist/index.js');
  ok(h?.arrived && h.copied === 1 && fs.existsSync(built) && fs.readFileSync(built, 'utf8').includes('candidate build'), `2 the candidate's built entry is copied into the snapshot (got ${JSON.stringify(h)})`);
  const after = realCodeOf('w', A.app, { reading: null });
  ok(after?.file && path.resolve(after.file) === built, `3 the real graph reaches w's built file after the hand-over (got ${JSON.stringify(after)}; before: ${JSON.stringify(before)})`);
  ok(!before?.file || path.resolve(before.file) !== built, `3b before the hand-over it did not (got ${JSON.stringify(before)})`);
  ok(JSON.stringify(h?.parentDiffers) === '["w"]', `4 the sides' builds differ: w is named, the parent side never given the candidate's file as its own (got ${JSON.stringify(h?.parentDiffers)})`);
  ok(listing(par) === lp && listing(cand) === lc, '7 the handed folders are unchanged (files and bytes)');
  // 5
  const B = snapshot('snapB');
  const h5 = await handOver({ builtParent: handed('builtB-parent', 'exports.from = "same";\n'), builtCandidate: handed('builtB-candidate', 'exports.from = "same";\n'), filesRoot: B.s, seconds: 5 });
  ok(h5?.arrived && h5.copied === 1 && h5.parentDiffers.length === 0, `5 the same bytes on both sides: nothing named (got ${JSON.stringify(h5)})`);
  // 6
  const C = snapshot('snapC');
  const h6 = await handOver({ builtParent: handed('builtC-parent', 'x\n', { done: false }), builtCandidate: handed('builtC-candidate', 'x\n'), filesRoot: C.s, seconds: 1 });
  ok(h6 && h6.arrived === false && /the built output of parent was not ready after 1 s: the attempt ran without it/.test(h6.why) && !fs.existsSync(path.join(C.s, 'packages/w/dist/index.js')), `6 no built.done within the bound: nothing copied, the words say so (got ${JSON.stringify(h6)})`);
  // 8
  const D = snapshot('snapD');
  const h8 = await handOver({ builtCandidate: handed('builtD-candidate', 'x\n', { exit: 1 }), filesRoot: D.s, seconds: 5 });
  ok(h8?.copied === 0 && !fs.existsSync(path.join(D.s, 'packages/w/dist/index.js')) && h8.refused.some((r) => /exited 1/.test(r)), `8 a failed build is not copied (got ${JSON.stringify(h8)})`);
  const E = snapshot('snapE');
  const h8b = await handOver({ builtCandidate: handed('builtE-candidate', 'x\n', { extra: { name: 'w2', folder: 'packages/w', wrote: ['packages/app/dist'], exit: 0 } }), filesRoot: E.s, seconds: 5 });
  ok(h8b?.refused.some((r) => /not under its own folder/.test(r)) && !fs.existsSync(path.join(E.s, 'packages/app/dist')), `8b a path outside its member's folder is refused (got ${JSON.stringify(h8b)})`);
  // 9
  const F = snapshot('snapF');
  const h9 = await handOver({ builtCandidate: handed('builtF-candidate', 'exports.from = "f";\n', { links: true }), filesRoot: F.s, seconds: 5 });
  const leaked = (() => { const out = []; const walk = (d) => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); const st = fs.lstatSync(p); if (st.isDirectory()) walk(p); else if (st.isFile() && fs.readFileSync(p, 'utf8').includes('STAND-IN SECRET')) out.push(p); else if (st.isSymbolicLink()) out.push(p); } }; walk(F.s); return out; })();
  ok(h9?.copied === 1 && leaked.length === 0 && (h9.refused ?? []).filter((r) => /is a link, not copied/.test(r)).length === 2, `9 no link followed: the stand-in's content never reaches the snapshot, both links named (leaked ${JSON.stringify(leaked)}; got ${JSON.stringify(h9)})`);
} finally { try { for (const n of fs.readdirSync(top)) if (n.startsWith('built')) chmodAll(path.join(top, n), 0o755); } catch { /* read-only folders made writable to remove them */ } fs.rmSync(top, { recursive: true, force: true }); }
console.log(`${all - failed} of ${all} checks pass`);
process.exit(failed ? 1 : 0);
