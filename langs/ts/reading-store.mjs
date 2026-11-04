// The reading store (lane w9ca, design/w9ca-reading-store.md): a per-PR reading a run would build again, read back from
// a folder outside the checkout when the same reading was built before, by this run's side or another (a mutant side and
// its parent read the same base, the same project and mostly the same changed texts).
//
// LEAN_READING_STORE=<dir> turns it on; without it every reading is built as before. A reading is stored under its key
// (what the caller hands it: the texts it reads by content, the project's options and files, the units) with lean's own
// identity (its commit and the diff of its tree, TypeScript's version, the LEAN_BREAK list), and beside the key the
// trace of its build: every question the build asked of the disk through TypeScript's system (a file read, by its
// hash; a file or a folder probed; a folder listed; a path resolved) with the answer it got. A stored reading is read
// back only when every question of its trace gets the same answer now: a file the PR does not touch that the reading
// read (an imported const enum), or a file that appeared where a resolution probed (src/lib.ts before src/lib/index.ts),
// makes it a miss, and the reading is built as before. LEAN_BREAK=w9ca-store-verify reads a stored reading on its key
// alone (tests/w9ca-reading-store.mjs).
//
// Paths: a side's files live in its own run folder (<runs>/<run>/sources) and its temporary copies carry the process
// id (.lean_head_<pid>_<name>), so the key, the trace and the value name the run's root and the pid by a token, and a
// reading built in one run's folder is read in another's.
//
// The reading itself is never changed: what is read back is the value the build returned, byte for byte. A build that
// throws stores nothing. Each variant is written whole or not at all (a temporary file renamed).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ts } from './common.mjs';
import { broken, breakList } from './break.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const hash = (v) => createHash('sha256').update(v).digest('hex');
const SCHEMA = 1;
const VARIANTS = 8; // the traces kept per key (a key whose reading read different disks): the newest first
const ROOT = '@lean-store-root@', PID = '@lean-store-pid@'; // printable: they are put into JSON text

export const storeDir = () => process.env.LEAN_READING_STORE || null;

// lean's identity, once per process: the commit of this checkout and the hash of its uncommitted diff, so a store is
// never read across two different leans (a copy without git history is named by the hash of its sources' names and sizes)
let identity = null;
function leanIdentity() {
  if (identity) return identity;
  const g = (args) => spawnSync('git', ['-C', here, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, LC_ALL: 'C' } });
  const head = g(['rev-parse', 'HEAD']), diff = head.status === 0 ? g(['diff', 'HEAD', '--', '.']) : null;
  const untracked = head.status === 0 ? g(['ls-files', '--others', '--exclude-standard', '--', '.']) : null;
  identity = head.status === 0 && diff.status === 0 && untracked.status === 0
    ? `${head.stdout.trim()} ${hash(diff.stdout + '\0' + untracked.stdout.split('\n').filter(Boolean).map((f) => { try { return f + '\0' + hash(fs.readFileSync(path.join(here, f))); } catch { return f; } }).join('\0'))}`
    : `unknown ${hash(fs.readdirSync(here).join('\0'))}`;
  return identity;
}

// the run's root and process id as tokens, in a value's JSON text and back
function codec(root) {
  const r = root ? path.resolve(root) : null;
  const pidName = new RegExp(`\\.lean_(head|base|values)_${process.pid}(?=[_.])`, 'g'), pidToken = new RegExp(`\\.lean_(head|base|values)_${PID}`, 'g');
  const encode = (text) => { let t = text.replace(pidName, `.lean_$1_${PID}`); if (r) t = t.split(r + path.sep).join(ROOT + '/').split(r).join(ROOT); return t; };
  const decode = (text) => { let t = text.split(ROOT).join(r ?? ROOT); return t.replace(pidToken, `.lean_$1_${process.pid}`); };
  return { encode, decode };
}
const toJSON = (v) => JSON.stringify(v, (k, x) => (x instanceof Map ? { '\u0000map': [...x] } : x instanceof Set ? { '\u0000set': [...x] } : x));
const fromJSON = (t) => JSON.parse(t, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? ('\u0000map' in x ? new Map(x['\u0000map']) : '\u0000set' in x ? new Set(x['\u0000set']) : x) : x));
const canonical = (v) => Array.isArray(v) ? v.map(canonical) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonical(v[k])])) : v;

// the questions a build asks of the disk, through TypeScript's system (every host the readings make reads through it)
const QUESTIONS = ['readFile', 'fileExists', 'directoryExists', 'getDirectories', 'realpath', 'readDirectory'];
const answer = (sys, q, args) => {
  const v = sys[q](...args);
  return q === 'readFile' ? (v === undefined ? null : hash(v)) : v === undefined ? null : v;
};
// a question as text: an argument left undefined (readDirectory's depth) is asked again undefined, never as null
const UNDEFINED = '\u0000undefined';
const askKey = (q, args) => JSON.stringify([q, ...args].map((a) => (a === undefined ? UNDEFINED : a)));
const askArgs = (text) => JSON.parse(text).map((a) => (a === UNDEFINED ? undefined : a));
let recorders = [];
let original = null;
function record(fn) {
  const trace = new Map();
  if (!recorders.length) {
    original = Object.fromEntries(QUESTIONS.filter((q) => typeof ts.sys[q] === 'function').map((q) => [q, ts.sys[q]]));
    for (const q of Object.keys(original)) ts.sys[q] = (...args) => {
      const v = original[q].apply(ts.sys, args);
      const key = askKey(q, args);
      for (const t of recorders) if (!t.has(key)) t.set(key, q === 'readFile' ? (v === undefined ? null : hash(v)) : v === undefined ? null : v);
      return v;
    };
  }
  recorders.push(trace);
  const done = () => {
    recorders = recorders.filter((t) => t !== trace);
    if (!recorders.length) { Object.assign(ts.sys, original); original = null; }
  };
  let value;
  try { value = fn(); } finally { done(); }
  return { value, trace };
}
// a trace still holds when every question gets the answer it got; a question is asked with the system as it is now
// (a recording in progress records it too: a stored reading read inside another's build is a read of that build)
function holds(trace, decode) {
  for (const [key, was] of trace) {
    const [q, ...args] = askArgs(decode(key));
    if (typeof ts.sys[q] !== 'function') return false;
    let now;
    try { now = answer(ts.sys, q, args); } catch { return false; }
    if (JSON.stringify(now) !== decode(JSON.stringify(was))) return false;
  }
  return true;
}

export const storeStats = { hit: 0, miss: 0, write: 0 };
const say = (kind, verb, key) => { storeStats[verb]++; if (process.env.LEAN_PHASE_CLOCK) console.error(`lean store ${kind} ${verb} ${key.slice(0, 16)}`); };

// the reading `build()` returns, read back from the store when a variant of `key` holds, else built (and stored).
// `root`: the folder the reading's files are named under (the run's sources), named by a token in the store
export function storedReading(kind, key, { root = null } = {}, build) {
  const dir = storeDir();
  if (!dir) return build();
  const { encode, decode } = codec(root);
  const id = hash(encode(toJSON(canonical({ schema: SCHEMA, kind, lean: leanIdentity(), ts: ts.version, node: process.versions.node, breaks: breakList().sort(), key }))));
  const folder = path.join(path.resolve(dir), kind, id.slice(0, 2), id);
  let variants = [];
  try { variants = fs.readdirSync(folder).filter((f) => f.endsWith('.json')).map((f) => path.join(folder, f)); }
  catch (e) { if (e.code !== 'ENOENT') console.error(`lean store: ${kind} unreadable (${e.code ?? e.name})`); }
  variants.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  for (const file of variants.slice(0, VARIANTS)) {
    let entry;
    try { entry = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
    if (entry.schema !== SCHEMA || entry.id !== id) continue;
    if (!broken('w9ca-store-verify') && !holds(new Map(entry.trace), decode)) continue;
    say(kind, 'hit', id);
    return fromJSON(decode(entry.value));
  }
  say(kind, 'miss', id);
  const { value, trace } = record(build);
  const text = encode(toJSON(value));
  const traced = [...trace].map(([k, v]) => [encode(k), JSON.parse(encode(JSON.stringify(v)))]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const file = path.join(folder, hash(JSON.stringify(traced)).slice(0, 32) + '.json');
  const temporary = `${file}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(temporary, JSON.stringify({ schema: SCHEMA, id, kind, trace: traced, value: text }));
    fs.renameSync(temporary, file);
    say(kind, 'write', id);
  } catch (e) { console.error(`lean store: ${kind} not written (${e.code ?? e.name})`); }
  finally { fs.rmSync(temporary, { force: true }); }
  return value;
}
