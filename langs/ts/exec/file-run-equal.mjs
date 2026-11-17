// (lane m-hard-survivors, design/file-run-equal.md) a changed code file whose runtime text is equal on both sides: every
// unit of it is decided before any unit runs, as no-run-change decides one unit (reach-row.mjs), with no run spent on it.
// The reading of each side: the text the loader reads (common.mjs sourceText: the Flow reading), emitted by TypeScript's
// single-file transpile, comments removed, printed by TypeScript's printer (formatting erased). Erased: types, annotations,
// `import type`, type-only declarations and exports; imports read only as types are elided. Kept as runtime: enums,
// decorators, decorator metadata (a decorated member's type annotation is a runtime value), parameter properties,
// namespaces and class fields (define semantics). Not read here (null, the file is run as before): a side with parse
// diagnostics, a declaration file, a file that declares a `const enum` (its members are inlined into its importers by the
// compiler), a renamed or copied file (its relative imports resolve elsewhere), a component, a side the change lacks.
// LEAN_BREAK=file-run-equal: no file is decided so
import { ts, sourceText } from '../common.mjs';
import { broken } from '../break.mjs';

const OPTIONS = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, removeComments: true, jsx: ts.JsxEmit.Preserve, experimentalDecorators: true, emitDecoratorMetadata: true, useDefineForClassFields: true, isolatedModules: true, allowJs: true, sourceMap: false };
const CODE = /\.(?:[cm]?[jt]sx?)$/i;
const printer = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed });
const kindOf = (f) => (/\.tsx$/i.test(f) ? ts.ScriptKind.TSX : /\.[cm]?ts$/i.test(f) ? ts.ScriptKind.TS : /\.jsx$/i.test(f) ? ts.ScriptKind.JSX : ts.ScriptKind.JS);
const holdsConstEnum = (sf) => { let found = false; const visit = (n) => { if (found) return; if (ts.isEnumDeclaration(n) && (ts.getModifiers?.(n) ?? []).some((m) => m.kind === ts.SyntaxKind.ConstKeyword)) found = true; else ts.forEachChild(n, visit); }; visit(sf); return found; };

// one side's runtime reading, or null when this reading does not apply to it
export function runtimeText(text, file) {
  const read = sourceText(text, file) ?? text;
  const sf = ts.createSourceFile(file, read, ts.ScriptTarget.Latest, true, kindOf(file));
  if (sf.parseDiagnostics?.length || holdsConstEnum(sf)) return null;
  const js = ts.transpileModule(read, { fileName: file, compilerOptions: OPTIONS, reportDiagnostics: false }).outputText;
  const jsx = /\.(?:tsx|jsx)$/i.test(file);
  return printer.printFile(ts.createSourceFile(jsx ? 'emit.jsx' : 'emit.js', js, ts.ScriptTarget.Latest, true, jsx ? ts.ScriptKind.JSX : ts.ScriptKind.JS));
}

// the ledger file `f` (ci/ledger.mjs) with its two texts: the reason it is decided, or null
export function fileRunEqual(f, texts) {
  if (broken('file-run-equal') || !f || !texts || texts.old == null || texts.new == null) return null;
  if (!CODE.test(f.file) || /\.d\.[cm]?ts$/i.test(f.file) || f.component || !['source', 'test'].includes(f.class) || (f.oldPath ?? f.file) !== (f.newPath ?? f.file) || ['R', 'C'].includes(f.status)) return null;
  try {
    const a = runtimeText(texts.old, f.oldPath ?? f.file), b = a === null ? null : runtimeText(texts.new, f.newPath ?? f.file);
    if (a === null || b === null || a !== b) return null;
  } catch { return null; }
  return 'no executable change at file level: the file\'s runtime text (types, comments and formatting erased; enums, decorators and their metadata, parameter properties and class fields kept) is equal on both sides, so no unit of it is run';
}
