// (lane m-world-restate-built, design/built-handover.md) the checker's built output, handed to lean's second attempt.
// The checker builds each workspace member a tested package needs with the member's own build script inside its sandbox
// (oracles.build_side) and hard-links what each successful build wrote into <work>/<sid>.built/parent and .../candidate,
// each path at its repository-relative place, with a manifest built.json (per member: name, folder, the paths written,
// the command, the exit) and a last file built.done (written also when a side built nothing). pr.mjs takes the two
// folders (--built-parent, --built-candidate); absent, lean runs as before, byte for byte.
// Before the second attempt only, lean waits for built.done of the sides given, within a bound (LEAN_BUILT_WAIT_SECONDS,
// default BUILT_WAIT_SECONDS); past it the attempt runs without the built output and the rows say so. It COPIES the
// candidate's manifest paths into its own snapshot (never a link back, never a write into the handed folders): only paths
// under the member's own folder, a folder the snapshot holds as a workspace member (its package.json), a file the
// snapshot does not hold already (a tracked file is never replaced). lean holds one tree: the head's snapshot, a parent
// file a copy beside its head file, reading the rest of the tree. So a member whose built files differ between the sides
// (the change touches it) would be read by a parent side as the candidate built it: those members are named
// (parentDiffers), and pr.mjs keeps the first row of a unit with a parent side when the hand-over holds such a member
// (never one side's output for the other). A member whose build did not exit 0 is not copied. LEAN_BREAK=built-handover:
// no hand-over, as before
import fs from 'node:fs';
import path from 'node:path';
import { broken } from '../break.mjs';

export const BUILT_WAIT_SECONDS = 1800; // (the lead's decision 1) of wall from lean's start
const inside = (dir, p) => { const r = path.relative(dir, p); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
export function readManifest(dir) {
  try { const j = JSON.parse(fs.readFileSync(path.join(dir, 'built.json'), 'utf8')); return Array.isArray(j) ? j : Array.isArray(j?.members) ? j.members : null; } catch { return null; }
}
export async function awaitBuilt(dirs, seconds, { now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const t0 = now(), done = (d) => fs.existsSync(path.join(d, 'built.done'));
  for (;;) {
    const missing = dirs.filter((d) => !done(d));
    if (!missing.length) return { arrived: true, waitedS: Math.round((now() - t0) / 1000) };
    if ((now() - t0) / 1000 >= seconds) return { arrived: false, waitedS: Math.round((now() - t0) / 1000), missing };
    await sleep(1000);
  }
}
// the files under a handed path, no link followed: a link (to a file or a folder) is never copied, and named
const filesUnder = (abs, links) => { let st; try { st = fs.lstatSync(abs); } catch { return []; } if (st.isSymbolicLink()) { links.push(abs); return []; } if (st.isDirectory()) return fs.readdirSync(abs).flatMap((n) => filesUnder(path.join(abs, n), links)); return st.isFile() ? [abs] : []; };
const realOf = (p) => { try { return fs.realpathSync(p); } catch { return null; } };
// the candidate's members copied into the snapshot `into`: { members: [{ name, folder, files }], copied, refused, files: Map(rel -> handed file) }
export function copyBuilt({ from, into }) {
  const members = readManifest(from);
  if (!members) return { members: [], copied: 0, refused: [`no readable built.json in ${from}`], files: new Map() };
  const out = { members: [], copied: 0, refused: [], files: new Map() };
  const fromReal = realOf(from), intoReal = realOf(into);
  for (const m of members) {
    if (!m || typeof m.folder !== 'string' || m.exit !== 0) { out.refused.push(`${m?.name ?? '?'}: its build exited ${m?.exit ?? 'with no exit'}`); continue; }
    const folder = path.normalize(m.folder);
    if (path.isAbsolute(folder) || folder.startsWith('..') || !fs.existsSync(path.join(into, folder, 'package.json'))) { out.refused.push(`${m.name}: ${m.folder} is no workspace member of the snapshot`); continue; }
    let n = 0;
    for (const p of m.wrote ?? m.paths ?? []) {
      const rel = path.normalize(String(p));
      if (path.isAbsolute(rel) || !inside(folder, rel) || rel === folder) { out.refused.push(`${m.name}: ${p} is not under its own folder`); continue; }
      const links = [];
      for (const f of filesUnder(path.join(from, rel), links)) {
        const r = path.relative(from, f), dst = path.join(into, r);
        // (the lead's rule 2) a build is the repository's code: an entry whose real place is outside the handed folder (a
        // folder above it a link) is refused, as is one whose place in the snapshot is outside the snapshot
        const fr = realOf(f); if (!fr || !fromReal || !inside(fromReal, fr)) { out.refused.push(`${m.name}: ${r} lies outside the handed folder (its real place ${fr ?? 'unread'})`); continue; }
        if (!inside(path.join(into, folder), dst) || fs.existsSync(dst)) continue; // never outside the member, never over a file the snapshot holds
        let up = path.dirname(dst); while (!fs.existsSync(up)) up = path.dirname(up);
        const ur = realOf(up); if (!ur || !intoReal || !inside(intoReal, ur)) { out.refused.push(`${m.name}: ${r} would be written through a link out of the snapshot (${ur ?? 'unread'})`); continue; }
        fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(f, dst, fs.constants.COPYFILE_EXCL); out.files.set(r, f); n++;
      }
      for (const l of links) out.refused.push(`${m.name}: ${path.relative(from, l)} is a link, not copied`);
    }
    out.members.push({ name: m.name, folder: m.folder, files: n }); out.copied += n;
  }
  return out;
}
const sameBytes = (a, b) => { try { return fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { return false; } };
// wait: false copies only what has arrived (no unit needs it), true waits up to the bound, counted from lean's start
// (startedMs; the lead's decision 1: 1800 s of wall from the start)
export async function handOver({ builtParent = null, builtCandidate = null, filesRoot, seconds = null, startedMs = null, wait = true } = {}) {
  if (broken('built-handover') || (!builtParent && !builtCandidate) || !filesRoot) return null;
  const total = seconds ?? Number(process.env.LEAN_BUILT_WAIT_SECONDS ?? BUILT_WAIT_SECONDS);
  const bound = !wait ? 0 : Math.max(0, total - (startedMs ? (Date.now() - startedMs) / 1000 : 0));
  const sides = [['parent', builtParent], ['candidate', builtCandidate]].filter(([, d]) => d).map(([s, d]) => [s, path.resolve(d)]);
  const w = await awaitBuilt(sides.map(([, d]) => d), bound);
  if (!w.arrived) { const late = sides.filter(([, d]) => w.missing.includes(d)).map(([s]) => s); return { arrived: false, waitedS: w.waitedS, why: `the built output of ${late.join(' and ')} was not ready after ${total} s: the attempt ran without it` }; }
  const c = builtCandidate ? copyBuilt({ from: path.resolve(builtCandidate), into: filesRoot }) : null;
  const differs = new Set();
  if (c && builtParent) for (const [r, f] of c.files) { const pf = path.join(path.resolve(builtParent), r); if (!sameBytes(pf, f)) { const m = c.members.find((x) => inside(path.normalize(x.folder), r)); if (m) differs.add(m.name); } }
  return { arrived: true, waitedS: w.waitedS, copied: c?.copied ?? 0, members: (c?.members ?? []).filter((m) => m.files).map((m) => m.name), refused: c?.refused ?? [], parentDiffers: [...differs], ...(builtCandidate ? {} : { note: 'no candidate folder given: nothing copied' }) };
}
