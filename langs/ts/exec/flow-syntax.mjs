// (lane w9ea, design/w9ea-loader-failures.md) A JavaScript file with Flow annotations, read as TypeScript reads a
// JavaScript file: TypeScript's parser takes most of Flow's annotation syntax as its own (`(x: number)`, `import type`,
// a return type) and the emit drops it; what it rejects (a cast `(x: T)`, an exact object `{| |}`, a variance `+k`, an
// inexact `...`, `?T`, `opaque type`, `declare`, `import typeof`) made a module whose emit no engine parses (`Unexpected
// token ':'`) or whose marks moved (`statement markers changed the function count`). Each place TypeScript's parse fails
// is read with Flow's grammar of a type (readType below, on TypeScript's own scanner) and that type's text is replaced by
// spaces, its line breaks kept: every statement, function and line keeps its position, so the reach probes and the
// witness lines (design/w9i-reach.md) read the file as written. A file TypeScript parses whole is never changed, and one
// the reading cannot make whole is returned as it was (its load fails as before, under its own message).
import { createRequire } from 'node:module';
import { broken } from '../break.mjs';
const ts = createRequire(import.meta.url)('../vendor/typescript/lib/typescript.js'); // common.mjs's own instance (common.mjs reads its programs' files through flowStripped)

const K = ts.SyntaxKind;
const VALUE_WORDS = new Set(['undefined', 'null', 'this', 'super', 'true', 'false']); // the values the scanner reads as keywords
const SCRIPT = /\.[cm]?jsx?$/i;
const MAX_PASSES = 400;
const cache = new Map(); // text -> stripped text (or the text itself)

const parse = (text) => ts.createSourceFile('flow.js', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const blank = (text, from, to) => text.slice(0, from) + text.slice(from, to).replace(/[^\n\r]/g, ' ') + text.slice(to);
const identLike = (k) => k === K.Identifier || (k >= K.FirstKeyword && k <= K.LastKeyword);
const word = (t, w) => identLike(t.kind) && t.text === w; // a contextual word (`type`, `from`, `opaque`): the scanner's kind for it varies

// a token reader over the text from `pos`: kind, start, end of each token; trivia skipped
function tokens(text, pos) {
  const sc = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, text);
  sc.setTextPos(pos);
  let cur = null;
  const next = () => { const kind = sc.scan(); cur = { kind, start: sc.getTokenStart(), end: sc.getTokenEnd(), text: sc.getTokenText(), nl: sc.hasPrecedingLineBreak() }; return cur; };
  next();
  return { get tok() { return cur; }, next, scanner: sc };
}

const OPEN = { [K.OpenParenToken]: K.CloseParenToken, [K.OpenBracketToken]: K.CloseBracketToken, [K.OpenBraceToken]: K.CloseBraceToken };
// past a bracketed group whose opener is the current token (angles count as brackets when `angles`): its end, or -1
function skipGroup(r, angles = false) {
  const stack = [];
  for (;;) {
    const t = r.tok;
    if (t.kind === K.EndOfFileToken) return -1;
    if (OPEN[t.kind]) stack.push(OPEN[t.kind]);
    else if (angles && t.kind === K.LessThanToken) stack.push(K.GreaterThanToken);
    else if (t.kind === K.CloseParenToken || t.kind === K.CloseBracketToken || t.kind === K.CloseBraceToken || (angles && t.kind === K.GreaterThanToken)) {
      if (stack.pop() !== t.kind) return -1;
      if (!stack.length) { r.next(); return t.end; }
    }
    if (!stack.length) return -1;
    r.next();
  }
}

// Flow's type grammar, read for its extent: the end of the type that starts at the current token, or -1
// `arrowReturn`: the type is an arrow function's return type, whose `=>` is the function's own
function readType(r, arrowReturn = false) {
  if (r.tok.kind === K.BarToken || r.tok.kind === K.AmpersandToken) r.next();
  let end = readPrimary(r, arrowReturn);
  if (end < 0) return -1;
  while (r.tok.kind === K.BarToken || r.tok.kind === K.AmpersandToken) { r.next(); end = readPrimary(r, arrowReturn); if (end < 0) return -1; }
  if (r.tok.kind === K.EqualsGreaterThanToken && !arrowReturn) { r.next(); end = readType(r); } // an unparenthesised function type `T => U`
  return end;
}
function readPrimary(r, arrowReturn = false) {
  let end;
  const t = r.tok;
  if (t.kind === K.QuestionToken) { r.next(); return readPrimary(r, arrowReturn); } // ?T
  if (t.kind === K.OpenParenToken || t.kind === K.LessThanToken) {
    if (t.kind === K.LessThanToken) { if (skipGroup(r, true) < 0 || r.tok.kind !== K.OpenParenToken) return -1; }
    end = skipGroup(r);
    if (end < 0) return -1;
    if (r.tok.kind === K.EqualsGreaterThanToken && !arrowReturn) { r.next(); return readType(r); }
  } else if (t.kind === K.OpenBraceToken || t.kind === K.OpenBracketToken) end = skipGroup(r);
  else if (t.kind === K.InterfaceKeyword) { r.next(); for (let n = 0; n < 4096 && r.tok.kind !== K.OpenBraceToken; n++) { if (r.tok.kind === K.EndOfFileToken) return -1; if (r.tok.kind === K.LessThanToken) { if (skipGroup(r, true) < 0) return -1; } else r.next(); } end = skipGroup(r); } // an inline interface type `interface extends A {…}`
  else if (t.kind === K.TypeOfKeyword) { r.next(); if (!identLike(r.tok.kind)) return -1; end = r.tok.end; r.next(); while (r.tok.kind === K.DotToken) { r.next(); if (!identLike(r.tok.kind)) return -1; end = r.tok.end; r.next(); } }
  else if (t.kind === K.StringLiteral || t.kind === K.NumericLiteral || t.kind === K.BigIntLiteral || t.kind === K.NoSubstitutionTemplateLiteral || t.kind === K.AsteriskToken) { end = t.end; r.next(); }
  else if (t.kind === K.MinusToken) { r.next(); if (r.tok.kind !== K.NumericLiteral && r.tok.kind !== K.BigIntLiteral) return -1; end = r.tok.end; r.next(); }
  else if (identLike(t.kind)) {
    end = t.end; r.next();
    while (r.tok.kind === K.DotToken) { r.next(); if (!identLike(r.tok.kind)) return -1; end = r.tok.end; r.next(); }
    if (r.tok.kind === K.LessThanToken && !r.tok.nl) { end = skipGroup(r, true); if (end < 0) return -1; }
    // a component type `component(...props: P) [renders T]`, and any `name(…)` of the type grammar
    if (r.tok.kind === K.OpenParenToken && r.tok.start === end) { end = skipGroup(r); if (end < 0) return -1; if (/^renders[?*]?$/.test(r.tok.text) || (word(r.tok, 'renders'))) { r.next(); if (r.tok.kind === K.QuestionToken || r.tok.kind === K.AsteriskToken) r.next(); end = readType(r); } }
  } else return -1;
  if (end < 0) return -1;
  // postfix: T[], T[K], T?.[K] on the same line
  for (;;) {
    if (r.tok.kind === K.OpenBracketToken && !r.tok.nl) { end = skipGroup(r); if (end < 0) return -1; continue; }
    if (r.tok.kind === K.QuestionDotToken && !r.tok.nl) { r.next(); if (r.tok.kind !== K.OpenBracketToken) return -1; end = skipGroup(r); if (end < 0) return -1; continue; }
    break;
  }
  if (r.tok.kind === K.PercentToken) { const s = r.tok; r.next(); if (r.tok.text === 'checks') { end = r.tok.end; r.next(); } else return s.start > end ? end : -1; } // `: boolean %checks`
  return end;
}
// an annotation `: T` whose colon is the current token: the end of T, or -1
function readAnnotation(r, arrowReturn = false) { if (r.tok.kind !== K.ColonToken) return -1; r.next(); return readType(r, arrowReturn); }
// type parameters `<T: Bound = D, +U>`: a group of angles
const readAngles = (r) => (r.tok.kind === K.LessThanToken ? skipGroup(r, true) : -1);
const endWithSemicolon = (r, end) => (r.tok.kind === K.SemicolonToken ? r.tok.end : end);

// a statement of Flow's own that starts at `pos` (`type X = …`, `opaque type`, `declare …`, `interface`, `import type`,
// `import typeof`, `export type …`): the end of its text, or -1
function flowStatement(text, pos) {
  const r = tokens(text, pos);
  let t = r.tok;
  if (t.kind === K.ImportKeyword) {
    r.next();
    if (!(r.tok.kind === K.TypeOfKeyword || (word(r.tok, 'type')))) return -1;
    r.next();
    if (word(r.tok, 'from')) { r.next(); if (r.tok.kind === K.StringLiteral) return -1; } // `import type from 'x'`: a default import named type
    for (let guard = 0; guard < 4096; guard++) { if (r.tok.kind === K.EndOfFileToken) return -1; if (r.tok.kind === K.StringLiteral) { const end = r.tok.end; r.next(); return endWithSemicolon(r, end); } r.next(); }
    return -1;
  }
  let exported = false;
  if (t.kind === K.ExportKeyword) { exported = true; r.next(); t = r.tok; }
  if (t.kind === K.DeclareKeyword || (word(t, 'declare'))) {
    r.next();
    if (r.tok.kind === K.ExportKeyword) r.next();
    if (r.tok.kind === K.DefaultKeyword) r.next();
    // declare var/let/const x: T; declare function f(…): T; declare class/module/interface … { … }; declare type …;
    // declare module.exports: T; whatever form: through its last group or annotation, up to `;` or the line's end
    let end = -1;
    for (let guard = 0; guard < 65536; guard++) {
      const k = r.tok.kind;
      if (k === K.EndOfFileToken) return end;
      if (end >= 0 && (k === K.SemicolonToken)) return r.tok.end;
      if (end >= 0 && r.tok.nl) return end;
      if (OPEN[k]) { end = skipGroup(r); if (end < 0) return -1; if (k === K.OpenBraceToken && r.tok.nl) return endWithSemicolon(r, end); continue; }
      if (k === K.LessThanToken) { end = skipGroup(r, true); if (end < 0) return -1; continue; }
      if (k === K.ColonToken) { end = readAnnotation(r); if (end < 0) return -1; continue; }
      if (k === K.EqualsToken) { r.next(); end = readType(r); if (end < 0) return -1; continue; }
      end = r.tok.end; r.next();
    }
    return -1;
  }
  if (exported && (word(t, 'type'))) {
    r.next();
    if (r.tok.kind === K.OpenBraceToken || r.tok.kind === K.AsteriskToken) { // export type { A, B } [from 'x'];
      let end = r.tok.kind === K.AsteriskToken ? (r.next(), r.tok.end) : skipGroup(r);
      if (end < 0) return -1;
      if (word(r.tok, 'from')) { r.next(); if (r.tok.kind !== K.StringLiteral) return -1; end = r.tok.end; r.next(); }
      return endWithSemicolon(r, end);
    }
    return typeAlias(r, false);
  }
  if (word(t, 'opaque')) { r.next(); if (!(word(r.tok, 'type'))) return -1; r.next(); return typeAlias(r, true); }
  if (word(t, 'type')) { r.next(); if (r.tok.nl || !identLike(r.tok.kind)) return -1; return typeAlias(r, false, true); }
  if (t.kind === K.InterfaceKeyword) {
    r.next(); if (!identLike(r.tok.kind)) return -1; r.next();
    for (let guard = 0; guard < 4096 && r.tok.kind !== K.OpenBraceToken; guard++) { if (r.tok.kind === K.EndOfFileToken) return -1; if (r.tok.kind === K.LessThanToken) { if (skipGroup(r, true) < 0) return -1; } else r.next(); }
    const end = skipGroup(r); return end < 0 ? -1 : endWithSemicolon(r, end);
  }
  return -1;
}
// `[opaque] type X<…> [: Super] [= T] [;]` from the name on
function typeAlias(r, opaque, named = false) {
  if (!named && !identLike(r.tok.kind)) return -1;
  let end = r.tok.end; r.next();
  if (r.tok.kind === K.LessThanToken) { end = readAngles(r); if (end < 0) return -1; }
  if (opaque && r.tok.kind === K.ColonToken) { end = readAnnotation(r); if (end < 0) return -1; }
  if (r.tok.kind === K.EqualsToken) { r.next(); end = readType(r); if (end < 0) return -1; } else if (!opaque) return -1;
  return endWithSemicolon(r, end);
}

// the annotation slots of the TypeScript reading: each node's `: T` (a parameter's, a declaration's, a return type, a
// property's) and its `<…>` (type parameters, type arguments), by where the slot's own text starts
function slots(sf, text) {
  const out = [];
  const colonBefore = (at) => { let i = at - 1; while (i >= 0 && /\s/.test(text[i])) i--; return text[i] === ':' ? i : -1; };
  // an arrow function with no `=>` is TypeScript's guess at a cast `(x: T)` (castAt reads it): its slots are not slots
  const guessed = (n) => (ts.isArrowFunction(n) && n.equalsGreaterThanToken.end === n.equalsGreaterThanToken.pos) || (ts.isParameter(n) && n.parent && guessed(n.parent));
  const visit = (n) => {
    if (n.type && ts.isTypeNode(n.type) && n.kind !== K.TypeAliasDeclaration && !guessed(n)) {
      const at = colonBefore(n.type.getStart(sf));
      if (at >= 0) out.push({ at, kind: 'annotation', arrowReturn: ts.isArrowFunction(n) });
    }
    for (const list of [n.typeParameters, n.typeArguments]) if (list && list.length) { let i = list.pos - 1; while (i >= 0 && /\s/.test(text[i])) i--; if (text[i] === '<') out.push({ at: i, kind: 'angles' }); }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
const slotEnd = (text, slot) => { const r = tokens(text, slot.at); return slot.kind === 'angles' ? readAngles(r) : readAnnotation(r, slot.arrowReturn); };

// the statements of the TypeScript reading, every depth, by start
function statements(sf) {
  const out = [];
  const visit = (n) => { if (ts.isStatement?.(n) || n.kind === K.ExpressionStatement || ts.isDeclarationStatement?.(n) || n.kind === K.ImportDeclaration || n.kind === K.ExportDeclaration) out.push({ start: n.getStart(sf), end: n.end }); ts.forEachChild(n, visit); };
  visit(sf);
  return out;
}

// a cast `(expr: T)` whose colon is at or before `p`: the colon is directly inside a parenthesis that no ternary `?` of
// its own level is pending in, and T ends at that parenthesis' close. The scan runs from the statement's start
function castAt(text, from, p) {
  const r = tokens(text, from);
  const stack = []; // per open bracket (or template): its kind, `q` the ternaries pending at its level
  const top = { q: 0 }; // the statement's own level
  let found = null, value = false; // value: the last token ends a value (a `/` after it divides, else starts a regex)
  for (let guard = 0; guard < 200000; guard++) {
    const t = r.tok;
    if (t.kind === K.EndOfFileToken || t.start > p) break;
    const level = stack.at(-1) ?? top;
    if (t.kind === K.TemplateHead) { stack.push({ kind: 'template', q: 0 }); value = false; r.next(); continue; }
    if (t.kind === K.CloseBraceToken && level.kind === 'template') { if (r.scanner.reScanTemplateToken(false) === K.TemplateTail) { stack.pop(); value = true; } else value = false; r.next(); continue; }
    if ((t.kind === K.SlashToken || t.kind === K.SlashEqualsToken) && !value) r.scanner.reScanSlashToken();
    if (OPEN[t.kind]) stack.push({ kind: t.kind, q: 0 });
    else if (t.kind === K.CloseParenToken || t.kind === K.CloseBracketToken || t.kind === K.CloseBraceToken) stack.pop();
    else if (t.kind === K.QuestionToken) {
      r.next(); value = false;
      if (![K.ColonToken, K.CloseParenToken, K.CommaToken, K.EqualsToken].includes(r.tok.kind)) level.q++; // `x?:` `x?)` mark an optional binding, no ternary
      continue;
    } else if (t.kind === K.ColonToken) {
      if (level.kind === K.OpenParenToken && level.q === 0) {
        const r2 = tokens(text, t.start);
        const end = readAnnotation(r2);
        if (end >= 0 && r2.tok.kind === K.CloseParenToken) found = { from: t.start, to: end };
      } else if (level.q > 0) level.q--;
    }
    value = t.kind === K.CloseParenToken || t.kind === K.CloseBracketToken || t.kind === K.CloseBraceToken || t.kind === K.Identifier || ['this', 'super', 'null', 'true', 'false'].includes(t.text) || t.kind === K.NumericLiteral || t.kind === K.StringLiteral || t.kind === K.TemplateTail || t.kind === K.NoSubstitutionTemplateLiteral || t.kind === K.RegularExpressionLiteral;
    r.next();
  }
  return found;
}

// type arguments of a call or a construction (`new Set<string>()`, `useReducer<S, A>(…)`), which TypeScript's parser
// does not read in a JavaScript file: a `<` written against the callee's name, its group a list of types, a `(` after it
function typeArgumentsAt(text, from, p) {
  const r = tokens(text, from);
  let prev = null, found = null;
  for (let guard = 0; guard < 200000; guard++) {
    const t = r.tok;
    if (t.kind === K.EndOfFileToken || t.start > p) break;
    if (t.kind === K.LessThanToken && prev && prev.end === t.start && (identLike(prev.kind) || prev.kind === K.GreaterThanToken)) {
      const r2 = tokens(text, t.start); r2.next();
      let end = -1;
      for (let n = 0; n < 64; n++) { if (readType(r2) < 0) break; if (r2.tok.kind === K.CommaToken) r2.next(); if (r2.tok.kind === K.GreaterThanToken) { end = r2.tok.end; r2.next(); break; } } // a trailing comma `<A, B,>` too
      if (end > 0 && r2.tok.kind === K.OpenParenToken) found = { from: t.start, to: end };
    }
    prev = t; r.next();
  }
  return found;
}

// (lane hs-load-rest, design/hs-load-rest.md rule J) a cast `expr as T` whose T is a type of Flow's grammar TypeScript's
// type parser does not read (`as component(...props: P)`, `as {| a: T |}`): the word `as` after a value, its Flow type
// reaching past `p`. The cast is erased as any `as` is: `as T` is blanked. LEAN_BREAK=hs-flow-as-cast
function asCastAt(text, from, p) {
  if (broken('hs-flow-as-cast')) return null;
  const r = tokens(text, from);
  let prev = null, found = null;
  // (lane hs-cov-load, design/hs-cov-load.md rule F3) a value written as a word the scanner reads as a keyword
  // (`undefined`, `null`, `this`) ends a value too, and a cast of a cast (`undefined as any as (Error, Array<CallSite>) =>
  // string`) follows a type, whose last token may be a keyword (`any`): the end of each cast's type read so far.
  // LEAN_BREAK=hs-flow-cast-chain: only an identifier, a literal or a closing bracket before `as`, as before
  const typeEnds = new Set();
  for (let guard = 0; guard < 200000; guard++) {
    const t = r.tok;
    if (t.kind === K.EndOfFileToken || t.start > p) break;
    const afterValue = prev && (prev.kind === K.CloseParenToken || prev.kind === K.CloseBracketToken || prev.kind === K.CloseBraceToken || prev.kind === K.Identifier || prev.kind === K.StringLiteral || prev.kind === K.NumericLiteral || prev.kind === K.NoSubstitutionTemplateLiteral || prev.kind === K.TemplateTail || (!broken('hs-flow-cast-chain') && (typeEnds.has(prev.end) || (identLike(prev.kind) && VALUE_WORDS.has(prev.text)))));
    if (afterValue && word(t, 'as') && !t.nl) {
      const r2 = tokens(text, t.end);
      const end = word(r2.tok, 'const') ? -1 : readType(r2);
      if (end >= 0) typeEnds.add(end);
      if (end >= p) found = { from: t.start, to: end };
    }
    prev = t; r.next();
  }
  return found;
}

// one place the parse fails, at `p`: the region of Flow syntax that made it fail, or null
function regionAt(sf, text, p) {
  // a Flow statement whose text reaches past p
  const all = statements(sf);
  const starts = all.map((s) => s.start).filter((s) => s <= p).sort((a, b) => b - a);
  // the statements a cast is read in: those holding p, innermost first, then the nearest before it
  const holding = all.filter((s) => s.start <= p && s.end >= p).map((s) => s.start).sort((a, b) => b - a);
  const lineStart = text.lastIndexOf('\n', p) + 1;
  for (const s of [...new Set([...starts.slice(0, 6), lineStart + (text.slice(lineStart).match(/^\s*/)[0].length)])]) {
    if (s > p) continue;
    const end = flowStatement(text, s);
    if (end > p || (end >= 0 && end === p)) return { from: s, to: end };
  }
  // an annotation slot whose Flow extent reaches past p
  const cand = slots(sf, text).filter((s) => s.at <= p).sort((a, b) => b.at - a.at);
  for (const s of cand.slice(0, 12)) { const end = slotEnd(text, s); if (end >= p && end > s.at) return { from: s.at, to: end }; }
  // a cast
  for (const s of [...new Set([...holding, ...starts.slice(0, 4), 0])]) { const c = castAt(text, s, p) ?? typeArgumentsAt(text, s, p) ?? asCastAt(text, s, p); if (c) return c; }
  // a class member's variance `+key` / `-key`
  const r = tokens(text, p);
  if ((r.tok.kind === K.PlusToken || r.tok.kind === K.MinusToken) && r.tok.start === p) return { from: p, to: r.tok.end };
  return null;
}

// (lane hs-cov-load, design/hs-cov-load.md rule F1) TypeScript's complaint at a `>` or a `}` in JSX text ("Did you mean
// `{'>'}`"): Babel 7's JSX and Flow's parser read the character as text, and TypeScript's own parse goes on and emits
// it as the child's text. No failure of the reading: it never stops the Flow reading of the places after it.
// LEAN_BREAK=hs-flow-jsx-text: a failure as any other, as before
const JSX_TEXT_CHAR = new Set([1381, 1382]);
export const jsxTextChar = (d) => JSX_TEXT_CHAR.has(d.code) && !broken('hs-flow-jsx-text'); // (lane m-hard-ask-flow-file-level) the ledger's file-level parse reads it so too (ci/ledger.mjs structural)

// the text TypeScript's parser reads whole, Flow's annotations blanked; the text itself when it parses whole already or
// cannot be made whole. LEAN_BREAK=w9ea-flow: never blanked, as before
export function flowStripped(text, file = '') {
  if (broken('w9ea-flow') || (file && !SCRIPT.test(file)) || /[\\/]node_modules[\\/]/.test(file)) return text;
  if (!cache.has(text)) { let reading; try { reading = flowReading(text); } catch { reading = { text, whole: false }; } cache.set(text, reading); } // TypeScript's parser asserting on a text: the text as it was
  const reading = cache.get(text);
  return reading.whole ? reading.text : text;
}
// the reading itself: `whole` when TypeScript's parser reads the text whole (`blanked` regions made it so), else `stuck`:
// the first place no Flow form explains
export function flowReading(text) {
  let out = text, sf = parse(out), blanked = 0;
  const failures = (sf) => sf.parseDiagnostics.filter((d) => !jsxTextChar(d));
  for (let pass = 0; pass < MAX_PASSES && failures(sf).length; pass++) {
    const first = failures(sf)[0], p = first.start;
    const region = regionAt(sf, out, p);
    if (!region || region.to <= region.from || !/\S/.test(out.slice(region.from, region.to))) return { text, whole: false, blanked, stuck: { at: p, message: ts.flattenDiagnosticMessageText(first.messageText, ' ') } };
    out = blank(out, region.from, region.to); blanked++;
    sf = parse(out);
  }
  if (failures(sf).length) return { text, whole: false, blanked, stuck: { at: failures(sf)[0].start, message: 'too many passes' } };
  // (lane hs-cov-load, design/hs-cov-load.md rule F2) a return type where the language has none: a set accessor's
  // (`set x(v: T): void`, Flow's own form) or a constructor's. TypeScript's parser takes it to report it, and its emit
  // keeps it as written (`set x(v): void {`), a module no engine parses (`Unexpected token ':'`). Blanked, as every
  // other annotation the emit would drop. LEAN_BREAK=hs-flow-accessor-type: kept
  if (!broken('hs-flow-accessor-type')) {
    const kept = [];
    const visit = (n) => { if ((ts.isSetAccessorDeclaration(n) || ts.isConstructorDeclaration(n)) && n.type) { const at = n.parameters.end, close = out.indexOf(')', at); if (close >= 0 && close < n.type.getStart(sf)) kept.push([close + 1, n.type.end]); } ts.forEachChild(n, visit); };
    visit(sf);
    for (const [from, to] of kept.reverse()) { out = blank(out, from, to); blanked++; }
    if (kept.length) sf = parse(out);
  }
  // (lane hs-cov-load, design/hs-cov-load.md rule F4) type arguments of a call or a construction (`createContext<T>(v)`,
  // `new Promise<T>(f)`, `useRef<T | null>(null)`) in a Flow file. TypeScript's parser reads no type arguments in a
  // JavaScript file: it reads `(createContext < T) > (v)`, two comparisons, with no diagnostic, so the reading above never
  // met them, and the module evaluated `false` where the program has a call (React's devtools contexts: `Cannot create
  // property 'displayName' on boolean 'false'`). Flow's parser and Babel's Flow syntax read a call. A file is Flow's when
  // its leading comment says `@flow` / `@noflow`, or when the reading above found Flow syntax in it. A `<` written against
  // the callee (a name, a member, `new C`) whose group reads whole as Flow types and ends at a `>` before `(` is blanked
  // with its group; the text must still parse whole. LEAN_BREAK=hs-flow-call-type-args: kept, as before
  if (!broken('hs-flow-call-type-args') && (blanked > 0 || /@(?:no)?flow\b/.test(text.slice(0, sf.statements[0]?.getStart(sf) ?? 0)))) {
    const sites = [];
    const callee = (n) => ts.isIdentifier(n) || ts.isPropertyAccessExpression(n) || (ts.isNewExpression(n) && !n.arguments);
    const visit = (n) => {
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === K.LessThanToken && callee(n.left) && n.left.end === n.operatorToken.getStart(sf)) {
        const lt = n.operatorToken.getStart(sf), r = tokens(out, lt); r.next();
        let end = -1;
        for (let k = 0; k < 64; k++) { if (readType(r) < 0) break; if (r.tok.kind === K.CommaToken) r.next(); if (r.tok.kind === K.GreaterThanToken) { end = r.tok.end; r.next(); break; } }
        if (end > 0 && r.tok.kind === K.OpenParenToken) sites.push([lt, end]);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
    if (sites.length) {
      let next = out;
      for (const [from, to] of sites.sort((a, b) => b[0] - a[0])) next = blank(next, from, to);
      const sf2 = parse(next);
      if (!failures(sf2).length) { out = next; sf = sf2; blanked += sites.length; }
    }
  }
  // (lane hs-edits-outside2) a statement with a `declare` modifier: JavaScript has none, TypeScript reads it in a
  // JavaScript file only to report it, and Flow reads it as a declaration of types (`declare export default (c: Config)
  // => API;`, `declare function f(x: T): U;`), which its stripper removes. TypeScript's parser takes some such statements
  // whole and its emit carries them as code (`declare export default (c) => X` emits a default export), so they are
  // blanked here as every other Flow annotation is, their line breaks kept. LEAN_BREAK=hs-flow-declare: kept
  if (!broken('hs-flow-declare')) {
    const declared = sf.statements.filter((st) => st.modifiers?.some((m) => m.kind === K.DeclareKeyword));
    for (const st of declared.reverse()) { out = blank(out, st.getStart(sf), st.end); blanked++; }
    if (declared.length && failures(parse(out)).length) return { text, whole: false, blanked, stuck: { at: declared[0].getStart(sf), message: 'a declare statement blanked leaves a text that does not parse' } };
  }
  return { text: out, whole: true, blanked };
}

// (lane w9ea) whether a JavaScript text holds JSX (an element, a fragment), read as TypeScript reads a JavaScript file
const jsxCache = new Map();
export function holdsJsx(text) {
  if (!/<[A-Za-z>]/.test(text)) return false;
  if (jsxCache.has(text)) return jsxCache.get(text);
  let found = false;
  const visit = (n) => { if (found) return; if (n.kind === K.JsxElement || n.kind === K.JsxSelfClosingElement || n.kind === K.JsxFragment) found = true; else ts.forEachChild(n, visit); };
  visit(parse(text));
  jsxCache.set(text, found);
  return found;
}
