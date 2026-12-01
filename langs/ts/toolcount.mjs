#!/usr/bin/env node
// (lane r3-checks) toolcount: lean's tool-specific knowledge, counted from its own source (no run): the lean half of the
// fitting measure (the checker's half: research/open-code-review/d3/harness/toolcount.py).
// An entry is
//   constants: a top-level constant (NAME = ..., upper case) whose string, template or regex literals name a tool, one entry
//              per array element or object property that names one;
//   inline:    inside a function, a comparison with a string naming a tool (===, !==, ==, !=), a `case` label, or a literal
//              array's `.includes(x)`.
// The tools: the table TOOLS (runners, package managers, bundlers, frameworks, DOM libraries, runtime globals).
// Read: langs/ts/**/*.{mjs,ts,js}; not vendor/, tests/, fixtures/, node_modules/, *.test.mjs, nor this file.
//   node toolcount.mjs                       the counts per tool and kind, then the totals
//   node toolcount.mjs --ceilings            the counts as toolcount-ceilings.json writes them
//   node toolcount.mjs --per-decided <N>     the entries per file decided (N files decided)
// tests/toolcount.mjs holds the counts to toolcount-ceilings.json; an added entry is declared in toolcount-declared.json
// ({kind, tool, name, reason}: one line of reason). LEAN_BREAK=toolcount: nothing counted.
import { isEntry } from './exec/file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { broken } from './break.mjs';

const require = createRequire(import.meta.url);
const ts = require('./vendor/typescript/lib/typescript.js');
export const here = path.dirname(fileURLToPath(import.meta.url));
const SELF = fileURLToPath(import.meta.url);

export const TOOLS = [
  ['vitest', /\bvitest\b/i], ['jest', /\bjest\b/i], ['mocha', /\bmocha\b/i], ['node:test', /node:test|--test\b/i],
  ['bun', /\bbun\b/i], ['npm', /\bnpm\b|\bnpx\b/i], ['pnpm', /\bpnpm\b/i], ['yarn', /\byarn\b/i],
  ['tsc/typescript', /\btsc\b|tsconfig/i], ['babel/ts-node/tsx', /\bbabel\b|ts-node|\btsx\b/i], ['eslint', /\beslint\b/i],
  ['vite/webpack/esbuild/rollup', /\bvite\b|webpack|esbuild|rollup/i], ['playwright/puppeteer', /playwright|puppeteer/i],
  ['c8/istanbul/lcov', /\bc8\b|istanbul|lcov/i], ['react', /\breact\b|react-dom|\bjsx\b/i], ['vue', /\bvue\b/i],
  ['svelte', /\bsvelte\b/i], ['angular', /@angular|\bangular\b/i], ['next/nuxt', /\bnext\/|\bnuxt\b|next\.config/i],
  ['jsdom/happy-dom', /jsdom|happy-dom/i], ['express/fastify/nest', /\bexpress\b|\bfastify\b|@nestjs/i],
  ['browser globals', /^(?:window|document|navigator|localStorage|sessionStorage|HTMLElement|customElements|location)$/],
  ['node globals', /^(?:process|Buffer|__dirname|__filename|global|globalThis|require|module)$/],
  ['go', /\bgo (?:test|build|mod)\b|go\.mod\b/], ['cargo/rust', /\bcargo\b|\brustc\b/i], ['git', /\bgit\b/i],
  // (lane h45, design/h45-corpus-names.md) the libraries lean fakes or models (library-units.mjs, exec/fakes/lib,
  // conformance/fakes.mjs, lint EFFECT_MODULES, exec/render-runtimes.mjs hookModules, callees.mjs): tool knowledge,
  // counted here as every other tool is
  ['lodash', /\blodash\b/i], ['zod', /\bzod\b/i], ['dayjs/luxon/date-fns', /\bdayjs\b|\bluxon\b|date-fns/i], ['uuid', /\buuid\b/i],
  ['axios', /\baxios\b/i], ['vscode', /\bvscode\b/i], ['preact', /\bpreact\b/i], ['undici', /\bundici\b/i],
  // (lane m-reach, 18 Nov: the g5 audit's four tools the counter did not see) the runners qunit and jasmine, the Flow type
  // dialect, and the V8 engine's own stop words
  ['qunit', /\bqunit\b/i], ['jasmine', /\bjasmine\b/i], ['flow', /@(?:\(\?:no\)\?)?flow\b|^flow$/], ['v8 messages', /heap out of memory|FATAL ERROR|Cannot read properties of|Cannot create property|is not a \(function\|constructor\)|does not provide an export named/],
];

export function sources(root = here) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (!['vendor', 'tests', 'fixtures', 'node_modules'].includes(e.name) && !e.name.startsWith('.')) walk(p);
      } else if (/\.(mjs|ts|js)$/.test(e.name) && !e.name.endsWith('.test.mjs') && path.resolve(p) !== SELF) out.push(p);
    }
  };
  walk(root);
  return out;
}

const literals = (node) => {
  const got = [];
  const visit = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || n.kind === ts.SyntaxKind.RegularExpressionLiteral
        || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) got.push(n.text ?? n.getText());
    ts.forEachChild(n, visit);
  };
  visit(node);
  return got;
};
const toolsOf = (texts) => TOOLS.filter(([, rx]) => texts.some((t) => rx.test(t))).map(([tool]) => tool);
const COMPARE = new Set([ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]);
const isFunction = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n);

export function count(root = here) {
  const res = { constants: {}, inline: {}, where: { constants: {}, inline: {} } };
  if (broken('toolcount')) return res;
  const add = (kind, tool, at) => {
    res[kind][tool] = (res[kind][tool] || 0) + 1;
    (res.where[kind][tool] ||= []).push(at);
  };
  for (const file of sources(root)) {
    const rel = path.relative(root, file);
    const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    for (const st of sf.statements) {
      if (!ts.isVariableStatement(st)) continue;
      for (const d of st.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || !/^[A-Z][A-Z0-9_]*$/.test(d.name.text) || !d.initializer) continue;
        let init = d.initializer;
        while (ts.isAsExpression?.(init) || ts.isParenthesizedExpression(init) || (ts.isNewExpression(init) && init.arguments?.length === 1 && ts.isArrayLiteralExpression(init.arguments[0]))) {
          init = ts.isNewExpression(init) ? init.arguments[0] : init.expression;
        }
        const members = ts.isArrayLiteralExpression(init) ? init.elements : ts.isObjectLiteralExpression(init) ? init.properties : [init];
        for (const m of members) for (const tool of toolsOf(literals(m).concat(ts.isPropertyAssignment(m) ? [m.name.getText(sf)] : []))) add('constants', tool, `${rel}:${d.name.text}`);
      }
    }
    const inFn = (n, fn) => {
      const name = isFunction(n) ? (n.name?.getText(sf) || fn) : fn;
      if (fn) {
        let lits = null;
        if (ts.isBinaryExpression(n) && COMPARE.has(n.operatorToken.kind)) lits = [n.left, n.right].filter((x) => ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)).map((x) => x.text);
        else if (ts.isCaseClause(n) && (ts.isStringLiteral(n.expression) || ts.isNoSubstitutionTemplateLiteral(n.expression))) lits = [n.expression.text];
        else if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'includes'
                 && ts.isArrayLiteralExpression(n.expression.expression)) lits = n.expression.expression.elements.filter((x) => ts.isStringLiteral(x)).map((x) => x.text);
        if (lits && lits.length) for (const tool of toolsOf(lits.filter((t) => t.length <= 30))) add('inline', tool, `${rel}:${fn}`);
      }
      ts.forEachChild(n, (c) => inFn(c, isFunction(n) ? name || '(anonymous)' : fn));
    };
    inFn(sf, null);
  }
  return res;
}

if (isEntry(import.meta.url)) {
  const got = count();
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  if (process.argv.includes('--ceilings')) {
    const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
    console.log(JSON.stringify({ constants: sorted(got.constants), inline: sorted(got.inline) }, null, 1));
  } else {
    for (const kind of ['constants', 'inline']) {
      console.log(`${kind}: ${sum(got[kind])}`);
      for (const [tool, n] of Object.entries(got[kind]).sort((a, b) => b[1] - a[1])) {
        console.log(`  ${tool.padEnd(28)} ${String(n).padStart(4)}  ${[...new Set(got.where[kind][tool])].slice(0, 5).join(', ')}`);
      }
    }
    const k = process.argv.indexOf('--per-decided');
    if (k > 0) {
      const decided = Number(process.argv[k + 1]);
      const total = sum(got.constants) + sum(got.inline);
      console.log(`entries per file decided: ${total} / ${decided} = ${(total / decided).toFixed(4)}`);
    }
  }
}
