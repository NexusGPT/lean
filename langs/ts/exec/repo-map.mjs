// (lane w9cp, design/w9cp-repository-loader.md) What lane B's loader reads from the repository's own loader: the map it
// declares from a bare specifier to one of its files, and the bootstrap globals one of its files defines.
//
// 1. The map (`repositoryModule`). A bare specifier the repository's own map resolves is the repository's code, loaded
//    as a relative import is: a `package.json` `imports` entry (`#x`, Node's subpath imports: always a file of that
//    package), and a tsconfig `paths` entry (common.mjs aliasTarget) whose target is in the importer's package (today's
//    rule) or in the package of the tsconfig that declares the entry, under that tsconfig's folder (the repository maps
//    its own files: node core's root tsconfig maps `internal/*` to `./lib/internal/*`, with no manifest anywhere, so
//    the importer's package is its own folder). A target that leaves both is another package's, a fake as before.
//    LEAN_BREAK=w9cp-map: the `paths` alias inside the importer's package alone, as before.
// 2. The bootstrap global (`bootstrapGlobal`). A name a module reads that no scope declares is the host's (run.mjs
//    loadDefining fakes it). When the repository declares it (an ambient declaration of the name in a declaration file
//    of the project that holds the reader) and exactly one source file of that project defines it (writes members of
//    the name while the name is free in it, as node core's lib/internal/per_context/primordials.js writes
//    `primordials.X`), that file is the name's definition: it is run in the sandbox's realm with the name bound to a
//    fresh object, which is the global from then on. It is run only when it reads no world: it imports nothing and
//    every name it reads free is the language's own (an intrinsic of a fresh realm) or the name itself. Otherwise the
//    name stays the fake, with the reason named (`env.repositoryRows`). LEAN_BREAK=w9cp-bootstrap: always the fake.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ts, aliasTarget, parseProjectConfig } from '../common.mjs';
import { broken } from '../break.mjs';
import { aliasTarget as configAlias, runConditions } from './environment.mjs'; // (lane w9cy) the test configuration's aliases; (lane hs-subpath-imports) the run's conditions

// ----- the map -----
const manifestOfDir = new Map(); // folder -> the folder of the nearest package.json at or above it, or null
export function packageDir(dir) {
  if (manifestOfDir.has(dir)) return manifestOfDir.get(dir);
  const up = path.dirname(dir);
  const out = fs.existsSync(path.join(dir, 'package.json')) ? dir : up === dir ? null : packageDir(up);
  manifestOfDir.set(dir, out);
  return out;
}
const configOfDir = new Map();
const nearestConfig = (dir) => { if (!configOfDir.has(dir)) configOfDir.set(dir, ts.findConfigFile(dir, ts.sys.fileExists, 'tsconfig.json') ?? null); return configOfDir.get(dir); };
const within = (dir, file) => file === dir || file.startsWith(dir + path.sep);
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

// Node's subpath imports (`#x`): the nearest package.json is the package scope; its `imports` maps the specifier (an
// exact key, else the key with one `*` whose prefix is longest) to a target, through the conditions Node matches for a
// require from source (node, require, import, module-sync, default, in the object's order). A `./` target of the package
// is read back to the source beside it (`.js` -> `.ts`, `.tsx`, `.mts`) when the built file is not in the checkout
// (lane hs-subpath-imports, design/hs-subpath-imports.md) and the user conditions the repository's run of the file hands
// node (environment.mjs runConditions: `--conditions x` of its test command, `npm run x -- ...` read through x) match
// beside node's own, in the object's order, as `node --conditions x` matches them (nodejs.org/api/packages.html,
// "Conditional exports", "Resolving user conditions")
const CONDITIONS = new Set(['node', 'require', 'import', 'module-sync', 'default']);
function conditionTarget(v, user = []) {
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) { for (const x of v) { const t = conditionTarget(x, user); if (t) return t; } return null; }
  if (v && typeof v === 'object') { for (const [k, x] of Object.entries(v)) if (CONDITIONS.has(k) || user.includes(k)) { const t = conditionTarget(x, user); if (t) return t; } }
  return null;
}
export function importsTarget(fromAbs, spec) {
  const dir = packageDir(path.dirname(fromAbs));
  if (!dir) return { reason: `no package.json above ${path.basename(fromAbs)} maps '${spec}'` };
  const imports = readJson(path.join(dir, 'package.json'))?.imports;
  if (!imports || typeof imports !== 'object') return { reason: `the package.json of ${path.basename(dir)} has no imports map for '${spec}'` };
  let target = null; const user = runConditions(fromAbs);
  if (Object.hasOwn(imports, spec) && !spec.includes('*')) target = conditionTarget(imports[spec], user);
  else {
    let best = null;
    for (const k of Object.keys(imports)) {
      const i = k.indexOf('*'); if (i < 0) continue;
      const pre = k.slice(0, i), suf = k.slice(i + 1);
      if (spec.length >= pre.length + suf.length && spec.startsWith(pre) && spec.endsWith(suf) && (!best || pre.length > best.pre.length)) best = { k, pre, suf };
    }
    if (best) { const t = conditionTarget(imports[best.k], user); target = t && t.split('*').join(spec.slice(best.pre.length, spec.length - best.suf.length)); }
  }
  if (!target) return { reason: `the imports map of ${path.basename(dir)}/package.json has no entry for '${spec}'` };
  if (!target.startsWith('./')) return null; // a package the map names (`#dep` -> `dep`): a package, the environment's
  const abs = path.resolve(dir, target);
  if (!within(dir, abs)) return { reason: `the imports map sends '${spec}' outside its package` };
  if (/\.d\.[mc]?ts$/.test(abs)) return null; // a declaration file: types alone, nothing to load (svelte's `#client`)
  const stem = abs.replace(/\.([mc]?)js$/, '');
  for (const c of [abs, ...(stem !== abs ? ['.ts', '.tsx', '.mts', '.cts'].map((e) => stem + e) : [])]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return { file: c, via: 'imports', map: path.join(dir, 'package.json'), ...(user.length ? { conditions: user } : {}) };
  return { reason: `the imports map sends '${spec}' to ${target}, which the checkout does not hold` };
}

// a bare specifier: { file, via, map } when the repository's own map names one of its files, { reason } when a map
// names it and lean cannot follow, null when no map does (a package, a builtin: the environment's). `reading` (lane
// w9cy, exec/environment.mjs): the test configuration's own aliases (vitest `resolve.alias` / `test.alias`, jest
// `moduleNameMapper`) are read first, as the runner resolves them before anything else; a target under node_modules is a
// package, the environment's
export function repositoryModule(fromAbs, spec, insideRoot = () => true, reading = null) {
  if (broken('w9cp-map')) { const a = aliasTarget(fromAbs, spec); return a && insideRoot(a) ? { file: a, via: 'paths' } : null; }
  if (reading) { const c = configAlias(reading, spec); if (c) return c; }
  if (spec.startsWith('#')) return importsTarget(fromAbs, spec);
  const a = aliasTarget(fromAbs, spec);
  if (!a) return null;
  if (insideRoot(a)) return { file: a, via: 'paths' };
  const cfg = nearestConfig(path.dirname(fromAbs)), home = cfg && path.dirname(cfg);
  if (home && within(home, a) && packageDir(home) === packageDir(path.dirname(a))) return { file: a, via: 'paths', map: cfg };
  return null;
}

// ----- the bootstrap global -----
let intrinsicNames = null;
const intrinsics = () => (intrinsicNames ??= new Set([...Object.getOwnPropertyNames(vm.runInNewContext('globalThis')), 'undefined', 'arguments']));
// the names a script reads that no scope of it declares, and whether it imports: TypeScript's binder on the file alone
function freeNames(file, text) {
  const host = ts.createCompilerHost({});
  const sf0 = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS); // read as TypeScript: a JavaScript file's binder would make `G.x = v` declare G (an expando)
  host.getSourceFile = (f) => (path.resolve(f) === path.resolve(file) ? sf0 : undefined);
  const program = ts.createProgram([file], { noLib: true, allowJs: true, noResolve: true, types: [] }, host);
  const checker = program.getTypeChecker(), sf = program.getSourceFile(file);
  const free = new Set(), written = new Set(); let imports = null;
  const nameOnly = (n, p) => (ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isQualifiedName(p) && p.right === n) || ((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p) || ts.isPropertySignature(p) || ts.isEnumMember(p)) && p.name === n) || (ts.isBindingElement(p) && p.propertyName === n) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p) || ts.isImportSpecifier(p) || ts.isExportSpecifier(p) || ts.isMetaProperty(p);
  const walk = (n) => {
    if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return;
    if (ts.isImportDeclaration(n) || ts.isImportEqualsDeclaration(n) || (ts.isExportDeclaration(n) && n.moduleSpecifier)) imports ??= n.moduleSpecifier?.text ?? 'a module';
    if (ts.isCallExpression(n) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require'))) imports ??= n.arguments[0] && ts.isStringLiteralLike(n.arguments[0]) ? n.arguments[0].text : 'a module';
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && (ts.isPropertyAccessExpression(n.left) || ts.isElementAccessExpression(n.left)) && ts.isIdentifier(n.left.expression) && !checker.getSymbolAtLocation(n.left.expression)) written.add(n.left.expression.text); // a member of a free name written: `G.x = v`, `G[k] = v`
    if (ts.isIdentifier(n) && n.parent && !nameOnly(n, n.parent) && !(ts.isShorthandPropertyAssignment(n.parent) ? checker.getShorthandAssignmentValueSymbol(n.parent) : checker.getSymbolAtLocation(n))) free.add(n.text);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return { free, written, imports };
}
// the source files of the project that holds `fromDir` (the nearest tsconfig): its declaration files and the rest
const projects = new Map();
function projectOf(fromDir) {
  const cfg = nearestConfig(fromDir);
  if (!cfg) return null;
  if (!projects.has(cfg)) {
    let parsed = null; try { parsed = parseProjectConfig(cfg); } catch { parsed = null; }
    const files = (parsed?.fileNames ?? []).map((f) => path.resolve(f)).filter((f) => !/[\\/]node_modules[\\/]/.test(f));
    projects.set(cfg, { cfg, home: path.dirname(cfg), declarations: files.filter((f) => /\.d\.[mc]?ts$/.test(f)), sources: files.filter((f) => !/\.d\.[mc]?ts$/.test(f)), defined: new Map() });
  }
  return projects.get(cfg);
}
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
// the file of the project that defines `name`: { file } (it reads no world), { file, reason } (it does), { reason } (the
// project declares the name and no file, or several, define it), null (the project does not declare the name)
export function definingFile(name, fromDir) {
  const p = projectOf(fromDir);
  if (!p || !/^[A-Za-z_$][\w$]*$/.test(name)) return null;
  if (p.defined.has(name)) return p.defined.get(name);
  const rel = (f) => path.relative(p.home, f);
  const declared = new RegExp(`\\b(?:namespace|const|var|let|function|class)\\s+${escapeRe(name)}\\b`);
  const decl = p.declarations.find((f) => declared.test(read(f)));
  let out = null;
  if (decl) {
    const writes = new RegExp(`(?<![\\w$.])${escapeRe(name)}\\s*(?:\\.\\s*[A-Za-z_$][\\w$]*|\\[[^\\]\\n]+\\])\\s*=(?!=)`);
    const defining = p.sources.filter((f) => { const t = read(f); return writes.test(t) && freeNames(f, t).written.has(name); }); // the text test first, the binder's on the few it keeps
    if (!defining.length) out = { reason: `\`${name}\` is declared by ${rel(decl)} and no file of the project defines its members` };
    else if (defining.length > 1) out = { reason: `\`${name}\`'s members are written by ${defining.length} files of the project (${defining.slice(0, 3).map(rel).join(', ')}): which runs first is the host's` };
    else {
      const file = defining[0], { free, imports } = freeNames(file, read(file));
      const world = [...free].filter((x) => x !== name && !intrinsics().has(x));
      out = imports ? { file, reason: `the file that defines \`${name}\` (${rel(file)}) imports '${imports}'` }
        : world.length ? { file, reason: `the file that defines \`${name}\` (${rel(file)}) reads \`${world.slice(0, 3).join('`, `')}\`, which the world gives` }
        : { file };
    }
    if (out?.file) out.rel = rel(out.file);
  }
  p.defined.set(name, out);
  return out;
}

// the global `name` for one sandbox: { value, file } loaded from its defining file, { reason } when the repository
// declares it and lean fakes it, null when the repository does not declare it (the fake as before, no row). The file
// runs in the sandbox's realm once per sandbox, while the environment is loading (its reads are the load's)
const evaluated = new WeakMap(); // ctx -> Map(name -> result)
// a namespace object the sandbox derives from the language's (its Math: the intrinsic as prototype, its own random), as
// one object holding every member, so a file that copies the namespace's own keys sees each of them
const flat = (v) => {
  if (!v || typeof v !== 'object') return v;
  const proto = Object.getPrototypeOf(v);
  if (!proto || proto === Object.prototype || Object.getPrototypeOf(proto) !== Object.prototype || !Object.getOwnPropertyNames(v).length) return v;
  return Object.defineProperties(Object.create(Object.prototype), { ...Object.getOwnPropertyDescriptors(proto), ...Object.getOwnPropertyDescriptors(v) });
};
export function bootstrapGlobal(env, ctx, name, fromDir) {
  if (broken('w9cp-bootstrap') || !fromDir) return null;
  let mine = evaluated.get(ctx); if (!mine) evaluated.set(ctx, (mine = new Map()));
  if (mine.has(name)) return mine.get(name);
  const d = definingFile(name, fromDir);
  let out = null;
  if (d && d.reason) out = { name, reason: d.reason, ...(d.rel ? { file: d.rel } : {}) };
  else if (d) {
    const wasLoading = env.loading; env.loading = true;
    try {
      const src = read(d.file);
      const js = /\.[mc]?js$/.test(d.file) ? src : ts.transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None }, fileName: d.file }).outputText;
      const value = vm.runInContext('({})', ctx);
      // its `globalThis` is the realm's global as the language defines it: each intrinsic, the sandbox's own where it
      // gives one (its clock, its random), never the bridge of the host's names (exec/bridge.mjs)
      const language = vm.runInContext('Object.create(null)', ctx);
      for (const k of intrinsics()) if (k !== 'globalThis' && k !== 'arguments') { try { language[k] = flat(vm.runInContext(k, ctx)); } catch { /* an intrinsic this realm lacks */ } }
      language.globalThis = language;
      vm.compileFunction(js, [name, 'globalThis'], { parsingContext: ctx, filename: d.file })(value, language);
      out = { name, value, file: d.rel };
    } catch (e) { out = { name, reason: `running ${d.rel} threw: ${String(e && e.message).split('\n')[0].slice(0, 160)}`, file: d.rel }; }
    finally { env.loading = wasLoading; }
  }
  mine.set(name, out);
  if (out) (env.repositoryRows ??= new Map()).set(`global:${name}`, out.reason ? { global: name, file: out.file ?? null, faked: out.reason } : { global: name, file: out.file, loaded: true });
  return out;
}
// the rows a bound names (run.mjs): every global and mapped module of either side, once
export function repositoryRows(envs) {
  const rows = new Map();
  for (const env of envs) for (const [k, v] of env?.repositoryRows ?? []) if (!rows.has(k)) rows.set(k, v);
  return rows.size ? [...rows.values()] : null;
}
