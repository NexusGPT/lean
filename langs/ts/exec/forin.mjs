// The keys of a drawn object a for-in reads (design/w9bf-reach-limits.md, lane w9bf). `for (const k in o)`,
// `Object.keys(o)` and `Object.entries(o)` read o's keys; the body then compares them (`k === 'payload'`), tests their
// text (`k.startsWith('rel ')`), matches them against a pattern whose captured part it tests in turn
// (`k.match(ATTR)[2].endsWith('.timeSamples')`), or converts them (`parseFloat(k)`). Lane B drew such an object from its
// fields alone (none: a computed key names no field), so the loop ran on no key the body tells apart. The keys drawn here
// are the literals in reach of the key (usage.mjs `keys`), the texts its conversions disagree on, and for each pattern a
// sample that matches it, alone and with each literal its captured part is tested against appended, kept only where it
// still matches. Syntax only, deterministic (the samples' stream is seeded by the pattern), on both versions' usage.
// LEAN_BREAK=reach-for-in: no keys
import { broken } from '../break.mjs';
import { sampleRegex } from './regex-sample.mjs';
import { makeRng } from './fake.mjs';
import { valuesOf } from './conversions.mjs';
import { createHash } from 'node:crypto';

export const MAX_KEYS = 16;
const CONVERTED_KEYS = ['', ' ', '1.5', '12px', '0x1A', '-0'];
export function forInKeys(node) {
  if (broken('reach-for-in')) return [];
  return keysOfKeyNode(node?.keys);
}
// (lane w9cl3, design/w9cl3-forin-reach.md) the keys of one key node: the list the reach rule draws an object with and the
// list a proposal's for-in dictionary keys (exec/proposed.mjs keysOf) are the same list, so the keys the loop tests are
// the keys the draw holds and the search keeps alone
export function keysOfKeyNode(kn) {
  if (!kn) return [];
  const out = [];
  const add = (k) => { if (typeof k === 'string' && k !== '__proto__' && k.length <= 200 && !out.includes(k) && out.length < MAX_KEYS) out.push(k); };
  for (const c of kn.compares ?? []) add(c);
  for (const c of kn.includes ?? []) add(c);
  const groupLits = kn.groups ? [...(kn.groups.includes ?? []), ...(kn.groups.compares ?? [])].filter((x) => typeof x === 'string') : [];
  for (const src of kn.matches ?? []) {
    let re; try { re = new RegExp(src); } catch { continue; }
    const rng = makeRng(createHash('sha256').update(`forin:${src}`).digest().readUInt32BE(0));
    const samples = sampleRegex(src, rng, 2) ?? [];
    for (const s of samples) { for (const L of groupLits) { const k = s + L; if (re.test(k)) add(k); } if (re.test(s)) add(s); }
  }
  if (kn.converted || kn.converts?.length) { for (const k of CONVERTED_KEYS) add(k); for (const f of kn.converts ?? []) for (const v of valuesOf(f)) if (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))) add(String(v)); }
  return out;
}
