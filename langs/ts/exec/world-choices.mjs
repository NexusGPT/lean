// Store the fake's choices, never a unit result. Both versions replay one
// common choice for the same operation, site and occurrence.
import {broken} from '../break.mjs';

export function conflictingWorld(witness) {
  if (witness?.worldChoices?.conflict !== true || broken('witness-world-choices')) return null;
  return {
    why:'the replay world is not common: the same fake request received different effective choices',
    worldChoices:{version:1,conflict:true}
  };
}

export const RECIPE_BYTES = 4096;
const menu = new Set(['fake','null','undefined','list','empty','zero','false','true']);
const kinds = new Set(['fault','menu','typed','drawn','number','string','boolean']);
const natural = n => Number.isSafeInteger(n) && n >= 0 && n <= 0xffffffff;
const valid = (kind,value) => kind === 'fault' ? typeof value === 'boolean' :
  kind === 'menu' ? menu.has(value) : natural(value);
const keyOf = (kind, path, occurrence) => JSON.stringify([kind,path,occurrence]);
export function mountedChoices(record) {
  if (record?.version !== 1 || !Array.isArray(record.entries) ||
      Buffer.byteLength(JSON.stringify(record)) > RECIPE_BYTES) return null;
  const result = new Map();
  for (const e of record.entries) {
    if (!Array.isArray(e) || e.length !== 4) return null;
    const [kind,path,n,value] = e, key = keyOf(kind,path,n);
    if (!kinds.has(kind) || typeof path !== 'string' || !natural(n) || !n || !valid(kind,value) || result.has(key)) return null;
    result.set(key,value);
  }
  return result;
}
// (the lead, design/common-world.md) ONE WORLD FOR THE TWO SIDES OF AN INPUT: `shared` is one ledger for the pair. The
// first side that makes a request (kind, place, occurrence) draws its effective choice; the other side takes it. A
// mounted choice (a replay) comes first, as before. LEAN_BREAK=common-world: no ledger, each side draws its own.
export const commonWorld = () => (broken('common-world') ? null : new Map());
export class WorldChoices {
  constructor(mounted, shared = null) { this.mounted=mounted; this.shared=shared; this.unmatched=0; this.counts=new Map(); this.entries=[]; this.bytes=32; }
  take(kind,path,drawn) {
    if (this.omitted && !this.mounted && !this.shared) return drawn;
    const site=JSON.stringify([kind,path]), n=(this.counts.get(site) ?? 0)+1;
    this.counts.set(site,n);
    const key=keyOf(kind,path,n), known=this.mounted?.has(key);
    if (this.mounted && !known) this.unmatched++;
    let value=known ? this.mounted.get(key) : drawn;
    if (!known && this.shared) { if (this.shared.has(key)) value=this.shared.get(key); else this.shared.set(key,value); }
    if (!this.omitted) {
      const entry=[kind,path,n,value];
      this.bytes += Buffer.byteLength(JSON.stringify(entry))+1;
      if (this.bytes > RECIPE_BYTES) { this.omitted='the effective choices exceed the witness recipe byte bound'; this.entries=[]; }
      else this.entries.push(entry);
    }
    return value;
  }
}
export function unmatchedChoices(parent,candidate) {
  return parent?.mounted && candidate?.mounted ? {unmatched:{parent:parent.unmatched,candidate:candidate.unmatched}} : {};
}
export const keptChoices = sides => mergeChoices(sides.parent.env.choices,sides.candidate.env.choices);
export function mergeChoices(p,c) {
  if (!p || !c) return {};
  const omitted=p.omitted ?? c.omitted;
  if (omitted) return {worldChoices:{version:1,omitted}};
  const common=new Map();
  for (const entry of [...p.entries,...c.entries]) {
    const [kind,path,n,value]=entry,key=keyOf(kind,path,n);
    if (common.has(key) && common.get(key)[3] !== value) return {worldChoices:{version:1,conflict:true,
      omitted:'the search gave the same fake request different effective choices on its two sides'}};
    common.set(key,entry);
  }
  if (!common.size) return {};
  const worldChoices={version:1,entries:[...common.values()]};
  if (Buffer.byteLength(JSON.stringify(worldChoices)) > RECIPE_BYTES) return {worldChoices:{version:1,omitted:'the effective choices exceed the witness recipe byte bound'}};
  return {worldChoices};
}
