// `fs`: an in-memory file tree. What the unit writes it reads back; what it never touched is drawn once, by the seed
// and the absolute path (absent, a file whose text is one of the unit's own strings, or an empty folder), and kept from
// then on, so a unit meets both a missing file and a present one across its inputs, and the same on both sides. Errors
// are Node's: ENOENT, EEXIST, ENOTDIR, EISDIR, ENOTEMPTY with Node's code, errno, syscall, path and message. The sync
// form, the promise form (`fs.promises`, `fs/promises`) and the callback form are the same operation on the same tree.
//
// The folders `/`, `/app` (the working directory), `/tmp` and `/home/lean` exist. A folder on the way to a path the unit
// asks about, and not decided yet, is a folder (something is asked for inside it); a folder the tree holds as absent, or
// a file in its place, fails as Node fails (ENOENT, ENOTDIR). A folder the run made began empty: what is in it is what
// the run put there. A folder's listing is what the tree holds in it.
//
// Which error: the kernel's path walk (path_resolution(7)) comes first. Every folder on the way to the path is looked up
// from the root down, and the first one that is not a folder decides: ENOENT when it is absent, ENOTDIR when it is a
// file (so `stat('/a/x')` with `/a` a file is ENOTDIR, `/a/b/x` with `/a` a file and `/a/b` absent too). Only a walk
// that reaches the last folder asks the operation's own question of the last component (ENOENT, EEXIST, EISDIR, ...).
import nodePath from 'node:path';
import realFs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { drawOf, drawnString, nodeError, worldPromise, nodeCallback, listOf, methodOf, entries, worldError, bytesOf, chanceTag } from './common.mjs';
import { resolveIn } from './path.mjs';
import { broken } from '../../break.mjs'; import { ROOT_MARKERS } from '../conventions.mjs';

const P = nodePath.posix;
const ROOTS = ['/', '/app', '/tmp', '/home', '/home/lean'];

// ----- (lane hs-load-files, design/hs-load-files.md) a file the module's load reads from its own project -----
// The repository's runner loads the module from the tree lean reads, so a file of that tree read while modules load (its
// own manifest, a schema, a template beside it) is the same file, the same bytes, under lean and under the runner: the read
// asks the world nothing and the path holds the file's own bytes. The condition: while modules load, the path is inside
// the project root (projectRootOf: the repository the module's file is in), no part of it is `.git`, its real path (every
// symbolic link followed) is inside the root's, and it names a regular file of at most OWN_BYTES. A path below a
// `node_modules` folder of the root is a file the install provides: the checker installs the repository's lockfile before
// the runner runs (harness/oracles.py), so the runner reads the installed file; lean holds its bytes when its tree holds the
// install, else a drawn text (as lane w9ep's load-present), and the read is no request either. The test states no stub of
// either; a case whose outcome rests on a drawn text, or on a file's modification time (the checkout's clock: a draw), fails
// the self-check, whose world draws them anew. Any other path (lean's working directory /app, an absolute path outside the
// root, a file the tree lacks outside node_modules) is drawn as before and stays a request. LEAN_BREAK=hs-load-files-project:
// no such file, every path drawn as before; LEAN_BREAK=hs-load-files-request: the bytes, but the read stays a request
const OWN_BYTES = 4 * 1024 * 1024;
export function projectRootOf(file) {
  let top = null;
  for (let d = nodePath.dirname(nodePath.resolve(file)); ; ) {
    if (realFs.existsSync(nodePath.join(d, ROOT_MARKERS.checkout))) return d; // the repository's checkout
    if (realFs.existsSync(nodePath.join(d, ROOT_MARKERS.manifest))) top = d; // else the outermost manifest's folder (a copy without .git)
    const up = nodePath.dirname(d); if (up === d) break; d = up;
  }
  return top;
}
function projectFile(env, p) {
  const root = env.projectRoot;
  if (!root || broken('hs-load-files-project')) return null;
  const rel = nodePath.relative(root, p);
  if (!rel || rel.startsWith('..') || nodePath.isAbsolute(rel)) return null;
  const parts = rel.split(nodePath.sep);
  if (parts.includes(ROOT_MARKERS.checkout)) return null;
  const installed = parts.includes(ROOT_MARKERS.install);
  const mtime = 1700000000000 + Math.floor(drawOf(env, `fs:${p}:mtime`) * 1e9); // the checkout's clock, which no tree states
  try {
    const real = realFs.realpathSync(p), up = nodePath.relative(realOf(root), real);
    if (up.startsWith('..') || nodePath.isAbsolute(up)) return installed ? drawnFile(env, p, mtime) : null;
    const st = realFs.statSync(real);
    if (!st.isFile() || st.size > OWN_BYTES) return installed && !st.isDirectory() ? drawnFile(env, p, mtime) : null;
    return { kind: 'file', data: realFs.readFileSync(real), mtime, own: installed ? 'install' : 'project' };
  } catch { return installed ? drawnFile(env, p, mtime) : null; } // absent from lean's tree (no install), or a read the sandbox refuses
}
const realOf = (d) => { try { return realFs.realpathSync(d); } catch { return d; } }; // a root the permission model lets the run read below, not at (lane B's worker reads lean's sources and the files' tree)
const drawnFile = (env, p, mtime) => ({ kind: 'file', data: Buffer.from(drawnString(env, `fs:${p}`), 'utf8'), mtime, own: 'install' });
// the operations a read of an own file answers wholly, each with the path argument it reads
const OWN_READS = new Set(['readFile', 'exists', 'access', 'stat', 'lstat', 'realpath']);

function tree(env) {
  const nodes = new Map(); // absolute path -> { kind: 'file', data: Buffer, mtime } | { kind: 'dir', mtime } | { kind: 'absent' }
  let tick = 0;
  const drawSet = (p, n) => Map.prototype.set.call(nodes, p, n); // (lane r3-no-real-act) a draw of what the world holds: no change of it
  const now = () => 1700000000000 + (++tick);
  for (const r of ROOTS) nodes.set(r, { kind: 'dir', mtime: 1700000000000 });
  // an undecided folder on the way to a path the unit asks about is a folder (something is asked for inside it), unless
  // a decided ancestor rules it out (absent, a file, or a folder the run made, which began empty)
  const folder = (p) => {
    const parent = P.dirname(p);
    const up = parent === p ? { kind: 'dir' } : nodes.has(parent) ? nodes.get(parent) : folder(parent);
    const n = up.kind === 'dir' && !up.made ? { kind: 'dir', mtime: 1700000000000 } : { kind: 'absent' };
    drawSet(p, n); return n;
  };
  // what the world holds at a path the run never touched: drawn once, by the seed and the path, then kept. (lane w9ep,
  // design/w9ep-fake-fidelity.md) While modules load, the path holds what the operation asks for (`want`: a file to read,
  // a folder to list), as every other request at load is answered by a handle and never faults (fake.mjs answer,
  // faultDraw): the module was written for a world that holds what its top level reads (its own manifest, an installed
  // package's file), and a failed load is no behaviour of the unit's. LEAN_BREAK=w9ep-load-present: drawn as at run time
  const at = (p, want = 'file') => {
    if (nodes.has(p)) return nodes.get(p);
    const parent = P.dirname(p);
    const up = parent === p ? { kind: 'dir' } : nodes.has(parent) ? nodes.get(parent) : folder(parent);
    if (up.kind !== 'dir' || up.made) { const n = { kind: 'absent' }; drawSet(p, n); return n; } // inside a file, an absent folder, or a folder this run made (it began empty): nothing
    if (env.loading && want === 'file') { const own = projectFile(env, p); if (own) { drawSet(p, own); return own; } } // (lane hs-load-files) a file of the project, or one the install provides
    const u = env.loading && !broken('w9ep-load-present') ? (want === 'dir' ? 0.9 : 0.5) : drawOf(env, `fs:${p}`);
    const n = u < 0.45 ? { kind: 'absent' } : u < 0.85 ? { kind: 'file', data: Buffer.from(drawnString(env, `fs:${p}`), 'utf8'), mtime: 1700000000000 } : { kind: 'dir', mtime: 1700000000000 };
    drawSet(p, n); return n;
  };
  // the path walk: null when every folder on the way to p is a folder, else the error of the first that is not
  const walk = (p) => {
    const ups = []; for (let q = P.dirname(p); ; q = P.dirname(q)) { ups.unshift(q); if (P.dirname(q) === q) break; }
    for (const q of ups) { const n = nodes.has(q) ? nodes.get(q) : folder(q); if (n.kind === 'absent') return 'ENOENT'; if (n.kind === 'file') return 'ENOTDIR'; }
    return null;
  };
  // the node at p once the walk reached it; a walk that fails throws its error, for the syscall that failed
  const reach = (p, syscall, shownPath, ...more) => { const e = walk(p); if (e) throw nodeError(e, syscall, shownPath, ...more); return at(p); };
  const listing = (p) => [...nodes.keys()].filter((k) => k !== p && P.dirname(k) === p && nodes.get(k).kind !== 'absent').map((k) => P.basename(k)).sort();
  return { nodes, at, walk, reach, listing, now };
}

// a path argument as Node reads it: a string, a Buffer, a file: URL; relative to the working directory
const pathArg = (x) => {
  if (typeof x === 'string') return resolveIn(x);
  if (Buffer.isBuffer(x)) return resolveIn(x.toString('utf8'));
  if (x instanceof URL || (x && typeof x === 'object' && typeof x.href === 'string' && x.protocol === 'file:')) return resolveIn(fileURLToPath(x.href));
  throw worldError(TypeError, `The "path" argument must be of type string or an instance of Buffer or URL. Received ${x === null ? 'null' : typeof x}`, { code: 'ERR_INVALID_ARG_TYPE' });
};
const encodingOf = (o) => (typeof o === 'string' ? o : o && typeof o === 'object' ? o.encoding ?? null : null);
const dataOf = (d, o) => (typeof d === 'string' ? Buffer.from(d, encodingOf(o) ?? 'utf8') : Buffer.isBuffer(d) ? Buffer.from(d) : ArrayBuffer.isView(d) ? Buffer.from(d.buffer, d.byteOffset, d.byteLength) : Buffer.from(String(d), 'utf8'));
const shown = (x) => (typeof x === 'string' ? x : Buffer.isBuffer(x) ? x.toString() : x?.href ?? String(x));

export function fsModel(env) {
  const t = tree(env);
  // (lane r3-no-real-act) an operation that changes the tree (writes, removes, renames, makes a node) changes the
  // machine in the repository's runner, unless the path is inside a folder this run made with mkdtemp (the test's own)
  let actor = null;
  const temps = new Set(); // the folders mkdtemp made: the test's own, removing one included
  const tempAt = (p) => { for (let q = p; ; q = P.dirname(q)) { if (temps.has(q)) return true; if (P.dirname(q) === q) return false; } };
  const changed = (k) => { if (actor && !tempAt(k)) env.noteAct?.(actor, `changes ${k}`); };
  t.nodes.set = function (k, v) { if (v?.temp) temps.add(k); Map.prototype.set.call(this, k, v); changed(k); return this; };
  t.nodes.delete = function (k) { changed(k); return Map.prototype.delete.call(this, k); };
  const acting = (path, f) => { const was = actor; actor = path; try { return f(); } finally { actor = was; } };
  const stats = (n) => {
    const file = n.kind === 'file';
    const s = { size: file ? n.data.length : 4096, mode: file ? 0o100644 : 0o40755, mtimeMs: n.mtime, mtime: new Date(n.mtime), ctimeMs: n.mtime, birthtimeMs: n.mtime, isFile: methodOf('Stats.isFile', () => file), isDirectory: methodOf('Stats.isDirectory', () => !file), isSymbolicLink: methodOf('Stats.isSymbolicLink', () => false) };
    return s;
  };
  // the operations, each on raw arguments, returning the value the sync form returns
  const ops = {
    readFile(a) {
      const p = pathArg(a[0]), n = t.reach(p, 'open', shown(a[0]));
      if (n.kind === 'absent') throw nodeError('ENOENT', 'open', shown(a[0]));
      if (n.kind === 'dir') throw nodeError('EISDIR', 'read', shown(a[0]));
      const enc = encodingOf(a[1]);
      return enc ? n.data.toString(enc) : Buffer.from(n.data);
    },
    writeFile(a) {
      const p = pathArg(a[0]), n = t.reach(p, 'open', shown(a[0]));
      const flag = a[2] && typeof a[2] === 'object' ? a[2].flag : undefined;
      if (flag === 'wx' && n.kind !== 'absent') throw nodeError('EEXIST', 'open', shown(a[0])); // O_CREAT | O_EXCL: anything there
      if (n.kind === 'dir') throw nodeError('EISDIR', 'open', shown(a[0]));
      const data = dataOf(a[1], a[2]);
      t.nodes.set(p, { kind: 'file', data: flag === 'a' && n.kind === 'file' ? Buffer.concat([n.data, data]) : data, mtime: t.now() });
      return undefined;
    },
    appendFile(a) {
      const p = pathArg(a[0]), n = t.reach(p, 'open', shown(a[0]));
      if (n.kind === 'dir') throw nodeError('EISDIR', 'open', shown(a[0]));
      t.nodes.set(p, { kind: 'file', data: Buffer.concat([n.kind === 'file' ? n.data : Buffer.alloc(0), dataOf(a[1], a[2])]), mtime: t.now() });
      return undefined;
    },
    exists(a) { let p; try { p = pathArg(a[0]); } catch { return false; } return !t.walk(p) && t.at(p).kind !== 'absent'; },
    access(a) { const p = pathArg(a[0]); if (t.reach(p, 'access', shown(a[0])).kind === 'absent') throw nodeError('ENOENT', 'access', shown(a[0])); return undefined; },
    stat(a) { return statAt(a, 'stat'); },
    lstat(a) { return statAt(a, 'lstat'); },
    mkdir(a) {
      const p = pathArg(a[0]), recursive = !!(a[1] && typeof a[1] === 'object' && a[1].recursive);
      // recursive (Node's MKDirp): a file on the way is ENOTDIR; an absent folder on the way is made, with every one below it
      const e = t.walk(p);
      if (e && !(recursive && e === 'ENOENT')) throw nodeError(e, 'mkdir', shown(a[0]));
      const n = t.at(p);
      // something at the path itself: EEXIST, except a folder asked for recursively, which is there already
      if (n.kind === 'dir' && recursive) return undefined;
      if (n.kind !== 'absent') throw nodeError('EEXIST', 'mkdir', shown(a[0]));
      if (!recursive) { t.nodes.set(p, { kind: 'dir', made: true, mtime: t.now() }); return undefined; }
      // every missing folder from the top (the walk found no file on the way), the first one made is the answer
      const chain = []; for (let q = p; t.at(q).kind === 'absent'; q = P.dirname(q)) chain.unshift(q);
      for (const c of chain) t.nodes.set(c, { kind: 'dir', made: true, mtime: t.now() });
      return chain[0];
    },
    readdir(a) {
      const p = pathArg(a[0]); if (!t.walk(p)) t.at(p, 'dir'); // (lane w9ep) a folder to list, at load
      const n = t.reach(p, 'scandir', shown(a[0]));
      if (n.kind === 'absent') throw nodeError('ENOENT', 'scandir', shown(a[0]));
      if (n.kind === 'file') throw nodeError('ENOTDIR', 'scandir', shown(a[0]));
      const names = t.listing(p);
      if (a[1] && typeof a[1] === 'object' && a[1].withFileTypes) return listOf(env, names.map((name) => { const k = t.nodes.get(P.join(p, name)).kind; return { name, parentPath: p, path: p, isFile: methodOf('Dirent.isFile', () => k === 'file'), isDirectory: methodOf('Dirent.isDirectory', () => k === 'dir'), isSymbolicLink: methodOf('Dirent.isSymbolicLink', () => false) }; }));
      return listOf(env, names);
    },
    unlink(a) { const p = pathArg(a[0]), n = t.reach(p, 'unlink', shown(a[0])); if (n.kind === 'absent') throw nodeError('ENOENT', 'unlink', shown(a[0])); if (n.kind === 'dir') throw nodeError('EISDIR', 'unlink', shown(a[0])); t.nodes.set(p, { kind: 'absent' }); return undefined; },
    rmdir(a) {
      const p = pathArg(a[0]), n = t.reach(p, 'rmdir', shown(a[0]));
      if (n.kind === 'absent') throw nodeError('ENOENT', 'rmdir', shown(a[0]));
      if (n.kind === 'file') throw nodeError('ENOTDIR', 'rmdir', shown(a[0]));
      if (t.listing(p).length && !a[1]?.recursive) throw nodeError('ENOTEMPTY', 'rmdir', shown(a[0]));
      removeUnder(p); return undefined;
    },
    rm(a, form) {
      // rm starts with an lstat; `force` forgives ENOENT. A file on the way stays ENOTDIR, except in rmSync with both
      // `recursive` and `force`: Node 24's rmSync is the binding's remove-all, which takes a path under a file as no entry
      // (observed: rmSync('/f/x', {recursive, force}) with /f a file returns; fs.rm and fs.promises.rm reject ENOTDIR)
      const p = pathArg(a[0]), o = a[1] && typeof a[1] === 'object' ? a[1] : {}, e = t.walk(p), n = e ? { kind: 'absent' } : t.at(p);
      if (e === 'ENOTDIR' && !(form === 'sync' && o.recursive && o.force)) throw nodeError('ENOTDIR', 'lstat', shown(a[0]));
      if (n.kind === 'absent') { if (o.force) return undefined; throw nodeError('ENOENT', 'lstat', shown(a[0])); }
      if (n.kind === 'dir' && !o.recursive) throw worldError(Error, `Path is a directory: rm returned EISDIR (is a directory) ${shown(a[0])}`, { code: 'ERR_FS_EISDIR' });
      removeUnder(p); return undefined;
    },
    rename(a) {
      // rename(2): both parent walks (the old name's, then the new one's) before the old name itself is looked up, then the
      // traps (a folder into itself EINVAL, onto its own ancestor ENOTEMPTY), then the kinds
      const from = pathArg(a[0]), to = pathArg(a[1]), sh = [shown(a[0]), shown(a[1])];
      for (const q of [from, to]) { const e = t.walk(q); if (e) throw nodeError(e, 'rename', ...sh); }
      const n = t.at(from), m = t.at(to);
      if (n.kind === 'absent') throw nodeError('ENOENT', 'rename', ...sh);
      if (from === to) return undefined;
      if (to.startsWith(from + '/')) throw nodeError('EINVAL', 'rename', ...sh);
      if (from.startsWith(to + '/')) throw nodeError('ENOTEMPTY', 'rename', ...sh);
      if (n.kind === 'file' && m.kind === 'dir') throw nodeError('EISDIR', 'rename', ...sh);
      if (n.kind === 'dir' && m.kind === 'file') throw nodeError('ENOTDIR', 'rename', ...sh);
      if (n.kind === 'dir' && m.kind === 'dir' && t.listing(to).length) throw nodeError('ENOTEMPTY', 'rename', ...sh);
      removeUnder(to); // what was at the new name is replaced
      const moved = [...t.nodes.entries()].filter(([k, v]) => (k === from || k.startsWith(from + '/')) && v.kind !== 'absent');
      removeUnder(from);
      for (const [k, v] of moved) t.nodes.set(to + k.slice(from.length), v);
      return undefined;
    },
    copyFile(a) {
      const from = pathArg(a[0]), to = pathArg(a[1]), sh = [shown(a[0]), shown(a[1])], n = t.reach(from, 'copyfile', ...sh);
      if (n.kind === 'absent') throw nodeError('ENOENT', 'copyfile', ...sh);
      if (n.kind === 'dir') throw nodeError('EISDIR', 'copyfile', ...sh);
      if (t.reach(to, 'copyfile', ...sh).kind === 'dir') throw nodeError('EISDIR', 'copyfile', ...sh);
      t.nodes.set(to, { kind: 'file', data: Buffer.from(n.data), mtime: t.now() });
      return undefined;
    },
    realpath(a) { const p = pathArg(a[0]); if (t.reach(p, 'realpath', shown(a[0])).kind === 'absent') throw nodeError('ENOENT', 'realpath', shown(a[0])); return p; },
    // (lane q-world-tests, design/fs-mkdtemp.md) Node's mkdtemp (uv_fs_mkdtemp): the prefix and six characters of
    // [A-Za-z0-9], a folder made there (empty, as every folder the run makes), its path the answer; the walk to the
    // prefix's folder fails as mkdir's does. The six characters are drawn by the seed, the prefix and the count, so both
    // sides make the same name. LEAN_BREAK=fs-mkdtemp: no such operation, the recording proxy answers as before
    ...(broken('fs-mkdtemp') ? {} : { mkdtemp(a) {
      if (typeof a[0] !== 'string' && !Buffer.isBuffer(a[0])) throw worldError(TypeError, `The "prefix" argument must be of type string. Received ${a[0] === null ? 'null' : typeof a[0]}`, { code: 'ERR_INVALID_ARG_TYPE' });
      const prefix = shown(a[0]), ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      for (let k = 0; ; k++) {
        const tail = [...bytesOf(env, chanceTag(env, `fs:mkdtemp:${prefix}:${t.temps = (t.temps ?? 0) + 1}`), 6)].map((b) => ABC[b % ABC.length]).join('');
        const name = prefix + tail, p = pathArg(name), e = t.walk(p);
        if (e) throw nodeError(e, 'mkdtemp', `${prefix}XXXXXX`);
        if (t.nodes.has(p) && t.nodes.get(p).kind !== 'absent' && k < 8) continue; // a path the run holds: libuv draws again (an untouched one is no draw: the name is new)
        t.nodes.set(p, { kind: 'dir', made: true, temp: true, mtime: t.now() }); // (lane r3-no-real-act) the test's own folder
        return name;
      }
    } }),
  };
  // stat and lstat: `throwIfNoEntry: false` answers undefined where there is no entry, ENOENT or ENOTDIR alike (Node's binding)
  function statAt(a, syscall) {
    const p = pathArg(a[0]), e = t.walk(p), n = e ? null : t.at(p), code = e ?? (n.kind === 'absent' ? 'ENOENT' : null);
    if (!code) return stats(n);
    if (a[1]?.throwIfNoEntry === false) return undefined;
    throw nodeError(code, syscall, shown(a[0]));
  }
  function removeUnder(p) { for (const k of [...t.nodes.keys()]) if (k === p || k.startsWith(p + '/')) t.nodes.set(k, { kind: 'absent' }); }
  // (lane hs-load-files) a read at load that an own file answered (projectFile) is no request of the world: its entry (and
  // the read of the operation on the way to it, `fs.readFileSync` held then called) leaves the trace for the computed
  // operations, as a quiet model's call is kept (fake.mjs compute). `entry`: the call's own entry, taken when the call starts
  const callEntry = (path) => { const tr = env.trace ?? []; const e = tr.at(-1); return env.loading && e && e.op === 'call' && e.path === path ? e : null; };
  const ownRead = (name, args, entry) => {
    if (!entry || !OWN_READS.has(name) || !env.compute || broken('hs-load-files-request')) return;
    let p; try { p = pathArg(args[0]); } catch { return; }
    if (!t.nodes.get(p)?.own) return;
    const tr = env.trace, at = tr.lastIndexOf(entry); if (at < 0) return;
    const before = tr[at - 1], held = before && before.op === 'get' && before.path === entry.path ? 1 : 0;
    for (const e of tr.splice(at - held, 1 + held)) env.compute(e.op, e.path, e.args);
  };
  const calls = {};
  for (const [name, op] of Object.entries(ops)) {
    calls[`${name}Sync`] = (args, self, k, path) => { const entry = callEntry(path); const v = acting(path, () => op(args, 'sync')); ownRead(name, args, entry); return v; };
    calls[`promises.${name}`] = (args, self, k, path) => { const entry = callEntry(path); return worldPromise(env, path, k, () => { const v = acting(path, () => op(args, 'promise')); ownRead(name, args, entry); return v; }); };
    // the callback form: the last argument is the callback; existsSync's callback form takes (exists) alone
    calls[name] = (args, self, k, path) => {
      const cb = args.length && typeof args[args.length - 1] === 'function' ? args[args.length - 1] : null;
      const rest = cb ? args.slice(0, -1) : args;
      if (!cb) throw worldError(TypeError, 'The "cb" argument must be of type function. Received undefined', { code: 'ERR_INVALID_ARG_TYPE' });
      if (name === 'exists') { const v = op(rest); Promise.resolve().then(() => { try { cb(v); } catch (e) { env.record('callback-throw', path, [String(e && e.message)]); } }); return undefined; }
      nodeCallback(env, path, cb, () => acting(path, () => op(rest, 'callback')));
      return undefined;
    };
  }
  delete calls['promises.exists']; // fs.promises has no exists
  // a drawn fault (fake.mjs: the world's unknown failures, EIO and the like) reaches the unit as the form reports a failure
  const faults = {};
  for (const name of Object.keys(ops)) {
    faults[`promises.${name}`] = (error, args, k, path) => worldPromise(env, path, k, () => { throw error; });
    faults[name] = (error, args, k, path) => { const cb = typeof args[args.length - 1] === 'function' ? args[args.length - 1] : null; if (!cb) throw error; if (name === 'exists') { Promise.resolve().then(() => cb(false)); return undefined; } nodeCallback(env, path, cb, () => { throw error; }); return undefined; };
  }
  const values = { constants: () => ({ F_OK: 0, R_OK: 4, W_OK: 2, X_OK: 1 }), 'promises.constants': () => ({ F_OK: 0, R_OK: 4, W_OK: 2, X_OK: 1 }) };
  // (lane w9ep) the path parameters (PathLike: a string, a Buffer, a URL), each form of each operation: the first, and the
  // second of the operations from one path to another
  const params = {};
  for (const name of Object.keys(calls)) { const op = name.replace(/^promises\./, '').replace(/Sync$/, ''); params[name] = /^(rename|copyFile|cp|link|symlink)$/.test(op) ? ['string', 'string'] : ['string']; }
  return { ...entries({ name: 'fs', calls, values, faults, objects: ['promises'], params }), tree: t };
}
