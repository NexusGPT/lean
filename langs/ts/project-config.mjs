// The tsconfig a file belongs to (lane w9cr, design/w9cr-strictness-of-the-repository.md): the nearest tsconfig.json
// above the file when its own `files`/`include`/`exclude` and extensions cover it, else the first of the projects it
// references (depth first) that covers it. A solution-style config (`"files": []` with `references`) covers nothing
// itself: TypeScript builds and its editor reads each file with the referenced project that lists it, and the
// solution's own options (often no target: ES5, no lib, no jsx, its own checkJs) are never applied to the file. When
// neither covers the file, the nearest one is kept (the reading before this lane). A copy lean reads beside a file under a dotted name (`.lean_base_<pid>_<name>`) is
// covered as the name it stands for. LEAN_BREAK=project-lookup: the nearest tsconfig.json, always.
import { broken } from './break.mjs';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const ts = createRequire(import.meta.url)('./vendor/typescript/lib/typescript.js');

// a config's own file specs and options, read without listing the folder (the specs are all that coverage needs)
const specsCache = new Map(); // tsconfig path + mtime -> {base, files, include, exclude, extensions, references} | null
const quietHost = { ...ts.sys, readDirectory: () => [], onUnRecoverableConfigFileDiagnostic: () => {} };
function specsOf(cfg) {
  let key; try { key = `${cfg}\0${fs.statSync(cfg).mtimeMs}`; } catch { return null; }
  if (specsCache.has(key)) return specsCache.get(key);
  let out = null;
  try {
    const src = ts.readJsonConfigFile(cfg, ts.sys.readFile);
    const base = path.dirname(cfg);
    const parsed = ts.parseJsonSourceFileConfigFileContent(src, quietHost, base, undefined, cfg);
    const s = src.configFileSpecs ?? {};
    const include = s.validatedIncludeSpecs?.length ? new RegExp(ts.getRegularExpressionForWildcard(s.validatedIncludeSpecs, base, 'files')) : null;
    const exclude = s.validatedExcludeSpecs?.length ? new RegExp(ts.getRegularExpressionForWildcard(s.validatedExcludeSpecs, base, 'exclude')) : null;
    out = { files: new Set((s.validatedFilesSpec ?? []).map((f) => path.resolve(base, f))), include, exclude,
      extensions: new Set(ts.getSupportedExtensions(parsed.options).flat()),
      references: (parsed.projectReferences ?? []).map((r) => ts.resolveProjectReferencePath(r)).filter((r) => fs.existsSync(r)) };
  } catch { out = null; }
  specsCache.set(key, out);
  return out;
}

// whether the config's own specs take the file in, as TypeScript lists a project's files
export function covers(cfg, abs) {
  const s = specsOf(cfg);
  if (!s) return false;
  const name = path.join(path.dirname(abs), path.basename(abs).replace(/^\.lean_(?:head|base)_\d+_/, ''));
  if (s.files.has(name)) return true;
  if (!s.include || !s.include.test(name) || (s.exclude && s.exclude.test(name))) return false;
  if (/[\\/]node_modules[\\/]/.test(path.relative(path.dirname(cfg), name))) return false; // TypeScript's default exclude
  return [...s.extensions].some((e) => name.endsWith(e));
}

// named: a tsconfig the caller names (--project); the search starts there instead of at the nearest one, so a named
// solution reads the referenced project that covers the file, as `tsc -b` builds it
const lookups = new Map(); // abs + named -> tsconfig | null
export function projectConfigOf(abs, named = null) {
  abs = path.resolve(abs);
  const key = `${abs}\0${named ?? ''}`;
  if (lookups.has(key)) return lookups.get(key);
  const nearest = named ? path.resolve(named) : ts.findConfigFile(path.dirname(abs), ts.sys.fileExists, 'tsconfig.json') ?? null;
  if (!nearest || broken('project-lookup') || !fs.existsSync(nearest)) { lookups.set(key, nearest); return nearest; }
  const seen = new Set();
  const visit = (cfg, depth) => {
    if (seen.has(cfg) || depth > 8) return null;
    seen.add(cfg);
    if (covers(cfg, abs)) return cfg;
    for (const r of specsOf(cfg)?.references ?? []) { const hit = visit(r, depth + 1); if (hit) return hit; }
    return null;
  };
  const out = visit(nearest, 0) ?? nearest;
  lookups.set(key, out);
  return out;
}
