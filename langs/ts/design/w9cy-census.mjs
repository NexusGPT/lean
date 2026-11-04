// (lane w9cy) The census of design/w9cy-environment-from-test-setup.md: over every repository of a record set, the
// environment reading of each unit file's package (exec/environment.mjs environmentOf: the runner, its config, the
// kind, the setup files, the declared globals, the aliases), and which of lean's refusal and ASK reasons that reading
// answers, read off the reason texts of lean's own records (the row's reason and its new:coverage records):
//   a free global at load (`X is not defined`: ASK(platform global), `load failed: X is not defined`, ASK(CommonJS
//   wrapper)), a package the loader could not resolve (ASK(undeclared external package): Cannot find module 'S', `an
//   import lean cannot follow`), a reach stop on a global (`names X (...)`), generated output, a test module.
//   node design/w9cy-census.mjs <out.json> <skeleton dir>=<records file>[=<set>] ...
// A skeleton dir is a checkout, or the skeleton /root/da-bench/w9cy/work/scripts/skeleton.py writes (every path of the
// commit, the manifests, configs and setup files with their contents). The unit files are the records' rows.
import fs from 'node:fs';
import path from 'node:path';
import { environmentOf, environmentGlobals, aliasTarget as configAlias, RUNNER_GLOBALS, domNames } from '../exec/environment.mjs';
import { repositoryModule, definingFile } from '../exec/repo-map.mjs';
import { workspaceEntry } from '../common.mjs';

const [out, ...args] = process.argv.slice(2);
const LOADER = new Set(['__dirname', '__filename', 'require', 'module', 'exports']);
// the names the sandbox answers with a model of its own (exec/run.mjs sandbox globals, the world model's host kind)
const HOST = new Set(['process', 'console', 'fetch', 'crypto', 'performance', 'Date', 'Math', 'setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'queueMicrotask', 'requestAnimationFrame', 'localStorage', 'sessionStorage', 'window', 'globalThis', 'global', 'self', 'Buffer', 'URL', 'Event', 'EventTarget', 'AbortController', 'AbortSignal', 'Request', 'Response', 'Headers', 'TextEncoder', 'TextDecoder', 'structuredClone']);
const GENERATED = /(?:^|[/\\])(?:__generated__|generated|dist|build)(?:[/\\]|$)|\.(?:generated|bundle)(?:\.[^/\\]+)?$/i;
const TEST_RUNNER = new Set(Object.values(RUNNER_GLOBALS).flat());
const rows = [], readings = [];
const texts = (r) => [String(r.reason ?? ''), ...(r.records ?? []).map((x) => String(x?.reason ?? ''))].filter(Boolean);
// the symptoms a reason text names: [{ symptom, name }]
function symptoms(t) {
  const out = [];
  for (const m of t.matchAll(/(?:ASK\((?:platform global|CommonJS wrapper|module evaluation)\): |load failed: |^|: )([A-Za-z_$][\w$]*) is not defined/g)) out.push({ symptom: /CommonJS wrapper/.test(m[0]) ? 'wrapper name at load' : 'free global at load', name: m[1] });
  for (const m of t.matchAll(/Cannot find (?:module|package) '([^']+)'/g)) out.push({ symptom: 'unresolved package at load', name: m[1] });
  for (const m of t.matchAll(/an import lean cannot follow: `([^`]+)`/g)) out.push({ symptom: 'import the reach cannot follow', name: m[1] });
  for (const m of t.matchAll(/\bnames ([A-Za-z_$][\w$]*) \(/g)) out.push({ symptom: 'reach stop on a global', name: m[1] });
  if (/ASK\(missing generated output\)/.test(t)) out.push({ symptom: 'generated output at load', name: (/'([^']+)'/.exec(t) ?? [])[1] ?? '' });
  if (/ASK\(test module\)/.test(t)) out.push({ symptom: 'test module', name: '' });
  if (/ASK\(build-injected env\)/.test(t)) out.push({ symptom: 'build-injected env at load', name: 'import.meta.env' });
  return out;
}
// what the reading answers for a symptom: the answer and who gives it
function answerOf(sym, reading, absFile, tree) {
  const globals = environmentGlobals(reading);
  if (sym.symptom === 'free global at load' || sym.symptom === 'reach stop on a global' || sym.symptom === 'wrapper name at load') {
    const n = sym.name;
    const g = globals.get(n);
    const setup = reading.setup.find((s) => (s.defines ?? []).includes(n));
    if (g && Object.hasOwn(g, 'value')) return { answer: 'declared global of the config', by: 'w9cy' };
    if (g && /global API/.test(g.source)) return { answer: `runner global (${reading.runner}, declared)`, by: 'w9cy' };
    if (g) return { answer: `host object of the kind (${reading.kind})`, by: 'w9cy' };
    if (setup) return { answer: `defined by a setup file (${path.relative(reading.dir ?? tree, setup.file)})`, by: 'w9cy' };
    if (TEST_RUNNER.has(n)) return { answer: `runner global, not declared (${reading.runner ?? 'no runner'}${reading.runner === 'vitest' ? ', globals not set' : ''})`, by: 'the runner' };
    if (LOADER.has(n)) return { answer: 'the loader\'s own name', by: 'w9cs (loader kind)' };
    if (HOST.has(n)) return { answer: 'a host global the sandbox models', by: 'w9cs (host kind)' };
    if (domNames().has(n)) return { answer: `a browser host object under kind ${reading.kind}`, by: 'w9cs (platform kind)' };
    let d = null; try { d = definingFile(n, path.dirname(absFile)); } catch { d = null; }
    if (d) return { answer: `bootstrap global (${d.reason ? 'faked: ' + d.reason.slice(0, 60) : 'loaded'})`, by: 'w9cp' };
    return { answer: 'the world\'s (a bridge name)', by: 'w9cs (bridge kind)' };
  }
  if (sym.symptom === 'unresolved package at load' || sym.symptom === 'import the reach cannot follow') {
    const s = sym.name;
    const a = configAlias(reading, s);
    if (a?.file) return { answer: `alias of the test configuration (${a.via})`, by: 'w9cy' };
    if (a?.reason) return { answer: `alias of the test configuration lean cannot follow: ${a.reason.slice(0, 80)}`, by: 'w9cy' };
    let m = null; try { m = repositoryModule(absFile, s, () => true, null); } catch { m = null; }
    if (m?.file) return { answer: `the repository's map (${m.via})`, by: 'w9cp' };
    if (m?.reason) return { answer: `the repository's map, not followed: ${m.reason.slice(0, 60)}`, by: 'w9cp' };
    let w = null; try { w = workspaceEntry(s, absFile); } catch { w = null; }
    if (w) return { answer: 'a workspace package', by: 'w9au' };
    if (GENERATED.test(s)) return { answer: 'a build output the checkout lacks', by: 'w9cs (generated kind)' };
    if (s.startsWith('.') || s.startsWith('/')) return { answer: 'a relative file the checkout lacks', by: 'the repository (missing)' };
    return { answer: reading.packages.present ? 'a package (installed)' : 'a package the checkout does not install', by: 'w9cs (undeclared/package kind)' };
  }
  if (sym.symptom === 'generated output at load') return { answer: 'a build output the checkout lacks', by: 'w9cs (generated kind)' };
  if (sym.symptom === 'test module') return { answer: 'a test module', by: 'the runner' };
  if (sym.symptom === 'build-injected env at load') return { answer: 'a build define', by: 'w9cs (bridge kind)' };
  return { answer: '?', by: '?' };
}
for (const arg of args) {
  const [tree, recFile, setName = 'set'] = arg.split('=');
  let doc; try { doc = JSON.parse(fs.readFileSync(recFile, 'utf8')); } catch (e) { rows.push({ set: setName, tree: path.basename(tree), error: `records: ${e.message}` }); continue; }
  const id = doc.instance_id ?? path.basename(recFile, '.json'), repo = doc.repo ?? id.split('#')[0];
  const seen = new Set();
  for (const r of doc.lean_rows ?? []) {
    const rel = r.file ?? r.path; if (!rel) continue;
    let abs = path.join(tree, rel), approx = false;
    if (!fs.existsSync(abs)) {
      // a file the tree does not hold (a tree of another commit of the repository, a deleted file): the reading of the
      // nearest folder of the tree that holds it, marked approximate; a file outside any package of the tree is an error
      let d = path.dirname(abs); while (!fs.existsSync(d) && d !== tree && d !== path.dirname(d)) d = path.dirname(d);
      if (!fs.existsSync(d) || !/\.(?:[cm]?[jt]sx?|vue|svelte)$/.test(rel)) { rows.push({ set: setName, id, repo, file: rel, unit: r.unit, error: 'file absent from the tree' }); continue; }
      abs = path.join(d, path.basename(rel)); approx = true;
    }
    let reading; try { reading = environmentOf(abs); } catch (e) { rows.push({ set: setName, id, repo, file: rel, unit: r.unit, error: `reading: ${e.message}` }); continue; }
    if (approx) reading = { ...reading, approx: true };
    const key = `${repo}\0${reading.runner}\0${reading.config ? path.relative(tree, reading.config) : ''}\0${reading.kind}`;
    if (!seen.has(key)) { seen.add(key); readings.push({ set: setName, id, repo, ...(reading.approx ? { approx: true } : {}), runner: reading.runner, config: reading.config ? path.relative(tree, reading.config) : null, wrapper: reading.wrapper ?? null, kind: reading.kind, kindFrom: reading.kindFrom, setup: reading.setup.map((s) => (s.file ? path.relative(tree, s.file) : s.package ?? s.missing ?? s.unread)), defines: reading.setup.flatMap((s) => s.defines ?? []), globalsRunner: reading.globals.runner.length, declared: Object.keys(reading.globals.declared), aliases: reading.aliases.length, maps: reading.maps, packages: reading.packages, env: Object.keys(reading.env), unread: reading.unread.slice(0, 5) }); }
    const syms = []; for (const t of texts(r)) for (const s of symptoms(t)) if (!syms.some((x) => x.symptom === s.symptom && x.name === s.name)) syms.push(s);
    for (const s of syms) { const a = answerOf(s, reading, abs, tree); rows.push({ set: setName, id, repo, file: rel, unit: r.unit, verdict: r.verdict, ...(approx ? { approx: true } : {}), symptom: s.symptom, name: s.name, ...a, runner: reading.runner, kind: reading.kind, config: reading.config ? path.relative(tree, reading.config) : null }); }
  }
}
fs.writeFileSync(out, JSON.stringify({ readings, rows }, null, 1));
console.log(`${readings.length} readings, ${rows.length} symptom rows -> ${out}`);
