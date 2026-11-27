// Lane B, retained state (research 14 design (a)): a class is a unit of state, and a program of method calls on ONE
// instance per side can show a difference no single call shows. For a class unit, P seeded programs of 1..L commands
// run on an instance built by the class's own constructor (its arguments drawn like a unit's); after every command the
// two sides' observations (outcome, the instance's fields, the trace, the reachable graph) are compared; the first
// divergence is shrunk by deleting commands while a divergence stays, and the shrunk program is the WITNESS. A clean
// run is PASS-bounded with the program and command counts in the certificate (bound.programs).
import {WorldChoices, unmatchedChoices, keptChoices, mountedChoices, commonWorld} from './world-choices.mjs';
import { snapshot, witnessRecord } from './record.mjs';
import { Environment, renderDrawn, makeRng, render } from './fake.mjs';
import { specOf, argsFor } from './spec.mjs';
import { inputsFor } from './gen.mjs';
import { ts, parseFile, topLevelFunctions, loadProgram } from '../common.mjs'; // parseFile (lane w9ee): a text reading builds no program
import { exploreRaces, hiddenStateOf } from './program.mjs';
import { broken } from '../break.mjs';

// maxCpuMs: the stage's share of the unit's CPU bound (exec/run.mjs: a quarter, the share the input search has). The
// programs run before the draws; a class whose commands are slow (a large module graph loaded per program, handlers
// driven per command) would otherwise spend the whole bound here and the unit would end spin-bound with no draw run.
// Past its share the stage stops between commands (or between the commands' specs it reads first, one per method of
// the class: a class of a hundred handlers spends minutes there), PASS-bounded with the programs and commands it ran and
// the share named (stop); the draws then run. LEAN_BREAK=programs-share: no share, the stage runs to its own end.
export async function runPrograms({ files, roots, spec, seed, ms, rt, project, recordHead, programs = 12, maxLen = 5, retired, maxCpuMs = Infinity, replay = null, cpuMs = () => { const c = process.cpuUsage(); return (c.user + c.system) / 1000; } }) {
  const cpu0 = cpuMs(), spent = () => cpuMs() - cpu0;
  const share = `the stage's share of the unit's CPU bound, ${Math.round(maxCpuMs / 1000)} s, was spent`;
  const className = spec.className;
  const members = spec.receiver?.members ?? {};
  const methodNames = Object.entries(members).filter(([, m]) => m.kind === 'method').map(([n]) => n);
  if (!className || !methodNames.length) return null;
  // the command alphabet of a unit: the unit itself and the methods whose text is the same on both sides, so a
  // divergence in a program is the unit's own; a method that changed too is checked by its own run
  const member = spec.member ?? spec.unit.split('.')[1];
  const fold = (u) => (u ? u.fn.getText().replace(/\s+/g, ' ') : null);
  const texts = {};
  for (const name of ['parent', 'candidate']) { try { const sf = parseFile(files[name], project); const fns = topLevelFunctions(sf); texts[name] = Object.fromEntries(methodNames.map((m) => [m, fold(fns.get(`${className}.${m}`))])); } catch { texts[name] = {}; } }
  const same = (m) => m === member || (texts.parent[m] && texts.parent[m] === texts.candidate[m]);
  // the instance both programs start from is the constructor's work: when the constructor changed, every program
  // diverges at its first command for the constructor's reason, which the constructor's own unit reports
  if (texts.parent.constructor !== undefined || texts.candidate.constructor !== undefined) { /* a member named constructor is never a method here */ }
  const ctorText = (name) => { try { const sf = parseFile(files[name], project); return fold(topLevelFunctions(sf).get(`${className}.constructor`)); } catch { return null; } };
  if (ctorText('parent') !== ctorText('candidate')) return { verdict: 'PASS-bounded', programs: 0, commands: 0, methods: [], skipped: 'the constructor changed, so the instances differ before any command; its own unit reports it' };
  // (lane hs-state) one program for every command's spec: a spec read builds a whole program of the project (common.mjs
  // loadProgram) when it is handed none, and a class of twenty methods spent the stage's share on twenty builds of one
  // program before its first command (n8n ActiveExecutions: 30.2 s of a 30 s share). LEAN_BREAK=hs-state-one-program: a build per spec.
  let loaded = null; if (!broken('hs-state-one-program')) try { loaded = loadProgram(files.candidate, { project }); } catch { loaded = null; }
  const specOpts = loaded ? { project, loaded } : { project };
  const specs = {};
  for (const m of methodNames) { if (spent() > maxCpuMs) return { verdict: 'PASS-bounded', programs: 0, commands: 0, methods: Object.keys(specs).sort(), stop: `${share} reading the commands' specs` }; if (!same(m)) continue; try { const s = specOf(files.candidate, `${className}.${m}`, specOpts); if (!s.isStatic && !s.accessor) specs[m] = s; } catch { /* a member without a unit of its own (inherited, overloaded) is not a command */ } }
  const cmds = Object.keys(specs).sort();
  if (!cmds.length) return null;
  let ctorSpec = null; try { ctorSpec = specOf(files.candidate, `${className}.constructor`, specOpts); } catch { ctorSpec = null; }
  const draw = (p) => { const rng = makeRng(seed * 7907 + p * 13 + 1); const len = 1 + Math.floor(rng() * maxLen); return Array.from({ length: len }, (_, k) => ({ method: k === len - 1 || !cmds.includes(member) ? (cmds.includes(member) ? member : cmds[Math.floor(rng() * cmds.length)]) : cmds[Math.floor(rng() * cmds.length)], index: p * 101 + k })); }; // the last command is the unit's own
  const run = async (program) => {
    const sides = {}, seen = { parent: [], candidate: [] }; // seen: each side's observations, command by command (the witness control)
    const programWorld = commonWorld(); // (the lead, design/common-world.md) one ledger for the two sides of a program
    for (const name of ['parent', 'candidate']) {
      const env = new Environment(seed * 7919 + 4242); env.shapes = spec;
      if (!broken('witness-world-choices')) env.choices = new WorldChoices(replay?.worldChoices ? mountedChoices(replay.worldChoices) : null, programWorld);
      if (replay?.vary) { env.replaySalt = 0x2d1f5a5a; env.replayRng = makeRng(((seed * 7919 + 4242) ^ 0x2d1f5a5a) >>> 0); } // (design/witness-replay.md) the replay's clock and Math.random moved
      if (program.some((c) => c.later)) env.quietFaults = true; // (lane hs-state) a later step reads what a completed unit left: no seeded fault ends the unit early (the drawn programs and the draws keep theirs)
      let exportsObj;
      try { exportsObj = await (await import('./run.mjs')).loadSettled(env, roots[name], files[name]); } catch (e) { // (lane m-loadfail) the load settled: a rejected top-level await is a failed load, as a top-level throw is
         return { harness: `${name}: load failed: ${String(e && e.message).slice(0, 160)}` }; }
      const Cls = (exportsObj.__lean_units ?? {})[className] ?? exportsObj[className];
      if (typeof Cls !== 'function') return { harness: `${name}: class ${className} not exported` };
      let inst = null, constructorArgs;
      // the constructor's arguments are drawn from its unit; a class that declares no constructor is built as `new C()`
      // builds it, with no arguments (its implicit constructor, as runClassRaces builds it)
      const args = ctorSpec ? inputsFor(ctorSpec, seed, 0, env) : []; constructorArgs = snapshot(env, args);
      try { inst = rt.guardedCall(env, () => Reflect.construct(Cls, ctorSpec ? argsFor(ctorSpec, args) : []), ms); } catch (e) { return { harness: `${name}: constructor threw ${String(e && e.message).slice(0, 120)}` }; }
      if (!inst) return { harness: `${name}: the constructor built no instance` };
      await new Promise((r) => setImmediate(r));
      env.trace.length = 0; env.pending.length = 0; env.calls.clear(); // what the constructor did is the program's starting state, not a command
      sides[name] = { env, Cls, inst, args: constructorArgs, commands: [], realmHeld: rt.realmGuard && !broken('realm-phase-guards') ? rt.realmGuard(name, 'class programs', 'class programs', true) : null }; // (the phase guards of 22 Nov) the side's additions away until its next command
    }
    // the instances as built, before any command: a construction that differs (a field initializer, an inherited or a
    // base constructor, which the text test above does not see) makes every program diverge for the constructor's
    // reason, which its own unit reports
    if (JSON.stringify(render({ ...sides.parent.inst })) !== JSON.stringify(render({ ...sides.candidate.inst }))) return { built: true };
    const steps = [];
    for (let k = 0; k < program.length; k++) {
      if (spent() > maxCpuMs) return { cut: true };
      const c = program[k]; const obs = {};
      for (const name of ['parent', 'candidate']) {
        const s = sides[name]; const args = inputsFor(specs[c.method], seed, c.index, s.env);
        if (c.keyFrom?.length && s.returned) for (const k of c.keyFrom) if (k < args.length && (typeof s.returned.value === 'string' || (typeof s.returned.value === 'number' && Number.isFinite(s.returned.value)))) { const sp = specs[c.method].params[k].spec; if (sp.kind === typeof s.returned.value || (sp.kind === 'union' && sp.options.some((o) => o && o.kind === typeof s.returned.value))) { args[k] = s.returned.value; break; } } // (lane hs-state) the key the unit returned on this side
        const method = s.Cls.prototype[c.method];
        if (typeof method !== 'function') return { harness: `${name}: ${c.method} is not a method` };
        const keep = (v) => { if (v && typeof v.then === 'function') v.then((x) => { s.returned = { value: x }; }, () => {}); else s.returned = { value: v }; return v; }; // what the command returned (a promise: its value once settled), for a later step's key
        const side = { env: s.env, unit: { call: (a) => keep(method.apply(s.inst, argsFor(specs[c.method], a))), receiver: { __own: () => ({ ...s.inst }) } } };
        obs[`${name}Args`] = renderDrawn(args); // the command's arguments as drawn, before the call writes them
        s.commands.push({ method: c.method, args: snapshot(s.env, args) });
        if (rt.realmGive && s.realmHeld) { rt.realmGive(s.realmHeld); s.realmHeld = null; } // (the phase guards) its own additions back for its command
        try { obs[name] = await rt.observe(side, specs[c.method], args, ms); } finally { if (rt.realmGuard && !broken('realm-phase-guards')) s.realmHeld = rt.realmGuard(name, 'class programs', 'class programs', true); }
        seen[name].push(obs[name]);
      }
      if (obs.parent.harness || obs.candidate.harness) return { harness: `command ${k} (${c.method}): ${obs.parent.harness ? 'parent ' + obs.parent.harness : 'candidate ' + obs.candidate.harness}` };
      steps.push({ method: c.method, args: obs.parentArgs });
      if (JSON.stringify(obs.parent) !== JSON.stringify(obs.candidate)) return { seen, ...unmatchedChoices(sides.parent.env.choices,sides.candidate.env.choices), ...keptChoices(sides), record: witnessRecord({ seed, leanHead: recordHead ?? 'unknown', input: null, sides, invocation: { kind: 'program', className } }), diverged: k, steps, parent: obs.parent, candidate: obs.candidate, where: rt.firstDifference(obs.parent, obs.candidate) };
    }
    return { steps, ...unmatchedChoices(sides.parent.env.choices,sides.candidate.env.choices), record: witnessRecord({ seed, leanHead: recordHead ?? 'unknown', input: null, sides, invocation: { kind: 'program', className } }) };
  };
  let commands = 0, ran = 0;
  // (design/witness-replay.md) the replay of one recorded program: run once on fresh instances of both versions, no draw,
  // no shrink, no control; its diverging command's two observations, or its steps when the two runs agree
  if (replay && Array.isArray(replay.program)) {
    { const k = replay.program.findIndex((c) => !c || typeof c.method !== 'string' || !cmds.includes(c.method)); if (k >= 0) return { replayed: { harness: `command ${k} of the recorded program names ${String(replay.program[k]?.method)}, which is no command of the class on both sides: the program no longer applies` } }; }
    const r = await run(replay.program.map((c) => ({ ...c })));
    if (r.harness || r.cut || r.built) return { replayed: { harness: r.harness ?? (r.cut ? 'the stage share was spent' : 'the two constructions build different instances') } };
    return { choices:r.unmatched ? {unmatched:r.unmatched} : {}, replayed: r.diverged === undefined ? { steps: r.steps, agreed: true } : { steps: r.steps, diverged: r.diverged, parent: r.parent, candidate: r.candidate, where: r.where } };
  }
  // (lane hs-state) the later steps: after the drawn programs, which end at the unit, one program per later step of
  // the unit's state, [unit, reader] (laterSteps): what the unit left in a field (a stored deferred it settles later, a
  // record a later method looks up) shows only when a method that reads it runs after it, handed the key the unit
  // returned. LEAN_BREAK=hs-state-later-steps: the drawn programs alone.
  const later = broken('hs-state-later-steps') || !cmds.includes(member) ? [] : laterSteps({ files, project, className, member, cmds, specs, seed, programs });
  const all = [...Array.from({ length: programs }, (_, p) => () => draw(p)), ...later.map((pr) => () => pr)];
  for (let p = 0; p < all.length; p++) {
    if (spent() > maxCpuMs) return { verdict: 'PASS-bounded', programs: ran, commands, methods: cmds, stop: share, ...(later.length ? { later: later.length } : {}) };
    let program = all[p]();
    if (retired?.includes(JSON.stringify(program))) continue;
    ran++; commands += program.length;
    const r = await run(program);
    if (r.cut) return { verdict: 'PASS-bounded', programs: ran, commands, methods: cmds, stop: share, ...(later.length ? { later: later.length } : {}) };
    if (r.harness) { if (p >= programs) continue; return { verdict: 'ASK', reason: `program ${p}: ${r.harness}`, programs: ran, commands, methods: cmds }; } // a later step that cannot run (its reader is no method on the instance) shows nothing; the drawn programs keep their ASK
    if (r.built) return { verdict: 'PASS-bounded', programs: 0, commands: 0, methods: [], skipped: 'the two constructions build different instances, so the instances differ before any command; the constructor reports it' };
    if (r.diverged === undefined) continue;
    program = program.slice(0, r.diverged + 1); let last = r; // the divergence and what led to it
    for (let i = program.length - 2; i >= 0; i--) { const trial = program.filter((_, j) => j !== i); if (retired?.includes(JSON.stringify(trial))) continue; const t = await run(trial); if (t.diverged !== undefined) { program = trial; last = t; } }
    // (lane m-speed, design/witness-control.md) the program that diverged is run twice more on fresh instances of both
    // versions: a side whose two runs differ differs from itself, and the divergence is the harness's (state carried
    // between loads), not the change's. The programs stage then reads ASK and the draws decide the unit. A replay that
    // cannot run is named (inconclusive) and the witness kept. LEAN_BREAK=witness-control: no replay, as before
    let control = null;
    if (!broken('witness-control')) {
      const a = await run(program), b = await run(program);
      if (a.harness || b.harness || a.cut || b.cut) control = { state: 'inconclusive', why: String(a.harness ?? b.harness ?? 'the stage share was spent').slice(0, 200) };
      else {
        const differs = ['parent', 'candidate'].filter((nm) => JSON.stringify(a.seen?.[nm]) !== JSON.stringify(b.seen?.[nm]));
        if (differs.length || a.diverged !== b.diverged) return { verdict: 'ASK', reason: `harness: the same version differs from itself on program ${p} (the ${(differs.length ? differs : ['parent', 'candidate']).join(' and the ')}, run twice on fresh instances): not a witness`, programs: ran, commands, methods: cmds, control: { state: 'self-differs', sides: differs } };
        control = { state: 'clean' };
      }
    } // greedy deletion: a command whose removal keeps a divergence was not needed
    if (retired?.includes(JSON.stringify(program))) continue;
    return { verdict: 'WITNESS', ...(control ? { control } : {}), ...(last.worldChoices ? {worldChoices:last.worldChoices} : {}), record: last.record, ...(broken('witness-recipe-data') ? {} : { programData: program.map((c) => ({ ...c })) }), program: last.steps, divergence: { command: last.diverged, method: last.steps[last.diverged].method, where: last.where, parent: last.parent, candidate: last.candidate }, seed, programIndex: p, programs: ran, commands, methods: cmds, ...(p >= programs ? { laterStep: true } : {}) };
  }
  return { verdict: 'PASS-bounded', programs: ran, commands, methods: cmds, ...(later.length ? { later: later.length } : {}) };
}

// (lane hs-state, design/hs-state-later-steps.md) the later steps of a unit's state: the fields the unit's text writes
// (`this.f = …`, `this.f[k] = …`, `this.f.x = …`, `delete this.f[k]`, `this.f.set(…)` and the other writing members of a
// collection, in its own body or a function nested in it, a `.finally` handler included), and every other command whose
// text reads one of them, itself or through a `this.g(…)` it calls. Each reader runs once after the unit on the same
// instance, on the unit's first draws (`starts`); a parameter of the reader whose declared type is a string or a number
// takes, on each side, what that side's unit call returned when it is a value of that type (keyFrom: an id the unit
// hands out and a later call names). Bounded: readers × starts programs of two commands, within the stage's share.
const WRITING = new Set(['set', 'add', 'delete', 'clear', 'push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill']);
function thisField(e) { // the field `f` of `this.f`, `this.f[k]`, `this.f.x.y` at the base of an expression, or null
  while (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) { if (e.expression.kind === ts.SyntaxKind.ThisKeyword) return ts.isPropertyAccessExpression(e) ? e.name.text : null; e = e.expression; }
  return null;
}
function fieldUse(fn) {
  const writes = new Set(), reads = new Set(), calls = new Set();
  const visit = (n) => {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) { const f = thisField(n.left); if (f) writes.add(f); }
    else if (ts.isDeleteExpression(n) || ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken))) { const f = thisField(n.expression ?? n.operand); if (f) writes.add(f); }
    else if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
      const callee = n.expression;
      if (callee.expression.kind === ts.SyntaxKind.ThisKeyword) calls.add(callee.name.text);
      else if (WRITING.has(callee.name.text)) { const f = thisField(callee.expression); if (f) writes.add(f); }
    }
    if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword) reads.add(n.name.text);
    ts.forEachChild(n, visit);
  };
  visit(fn);
  return { writes, reads, calls };
}
export function laterSteps({ files, project, className, member, cmds, specs, seed, programs, starts = 2 }) {
  let fns; try { fns = topLevelFunctions(parseFile(files.candidate, project)); } catch { return []; }
  const use = new Map(); const of = (m) => { if (!use.has(m)) { const u = fns.get(`${className}.${m}`); use.set(m, u ? fieldUse(u.fn) : null); } return use.get(m); };
  const own = of(member); if (!own || !own.writes.size) return [];
  const readsOf = (m, seen = new Set()) => { const u = of(m); if (!u || seen.has(m)) return new Set(); seen.add(m); const r = new Set(u.reads); for (const g of u.calls) if (g !== m) for (const f of readsOf(g, seen)) r.add(f); return r; };
  const readers = cmds.filter((m) => m !== member && [...readsOf(m)].some((f) => own.writes.has(f) && !(fns.has(`${className}.${f}`))));
  const keyed = (m) => (specs[m]?.params ?? []).map((p, k) => [k, p.spec]).filter(([, s]) => s && (s.kind === 'string' || s.kind === 'number' || (s.kind === 'union' && s.options.some((o) => o && (o.kind === 'string' || o.kind === 'number'))))).map(([k]) => k);
  const out = [];
  for (let q = 0; q < starts; q++) for (const m of readers) out.push([{ method: member, index: programs * 101 + q, later: true }, { method: m, index: programs * 101 + q + 1, keyFrom: keyed(m), later: true }]);
  return out;
}

// Races on retained state (design/schedules.md): two calls of an async method on ONE instance per side, the second
// arriving while the first is pending, under the conflict-bounded order set of program.mjs. The instance is the
// class's own construction; a field read or write goes through a proxy that names the cell for the dependency relation.
export async function runClassRaces({ files, roots, spec, seed, ms, rt, project }) {
  const className = spec.className, member = spec.member ?? spec.unit.split('.')[1];
  if (!spec.isAsync || !className || spec.isStatic || spec.accessor || member === 'constructor') return null;
  const hidden = hiddenStateOf(files.parent, project) ?? hiddenStateOf(files.candidate, project);
  if (hidden === 'private') return { verdict: 'PASS-bounded', stats: null, skipped: 'a private name (#field): the receiver cannot be observed through a proxy' };
  const fold = (u) => (u ? u.fn.getText().replace(/\s+/g, ' ') : null);
  const ctorText = (name) => { try { const sf = parseFile(files[name], project); return fold(topLevelFunctions(sf).get(`${className}.constructor`)); } catch { return null; } };
  if (ctorText('parent') !== ctorText('candidate')) return { verdict: 'PASS-bounded', stats: null, skipped: 'the constructor changed, so the instances differ before any call; its own unit reports it' };
  let ctorSpec = null; try { ctorSpec = specOf(files.candidate, `${className}.constructor`, { project }); } catch { ctorSpec = null; }
  const mount = async (name, p) => {
    const env = new Environment(seed * 7919 + 5151 + p); env.shapes = spec;
    const exportsObj = rt.sandbox(env, roots[name]).load(files[name]);
    const Cls = (exportsObj.__lean_units ?? {})[className] ?? exportsObj[className];
    if (typeof Cls !== 'function') throw new Error(`${name}: class ${className} not exported`);
    const inst = rt.guardedCall(env, () => Reflect.construct(Cls, ctorSpec ? argsFor(ctorSpec, inputsFor(ctorSpec, seed, 0, env)) : []), ms);
    await new Promise((r) => setImmediate(r));
    env.trace.length = 0; env.pending.length = 0; env.calls.clear(); // what the constructor did is the starting state
    const method = Cls.prototype[member];
    if (typeof method !== 'function') throw new Error(`${name}: ${member} is not a method`);
    const owned = (t, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(t, k);
    const self = new Proxy(inst, { // a field holding an object escapes to its reader: whoever holds it may change it later
      get(t, k, r) { if (owned(t, k)) { const v = t[k]; env.access?.(`this.${k}`, v !== null && (typeof v === 'object' || typeof v === 'function') && !v.__isFake ? 'object' : 'r'); } return Reflect.get(t, k, r); },
      set(t, k, v) { if (typeof k === 'string') env.access?.(`this.${k}`, 'w'); return Reflect.set(t, k, v); },
    });
    const args = [inputsFor(spec, seed, p, env), inputsFor(spec, seed, p, env)];
    return { env, start: [() => method.apply(self, argsFor(spec, args[0])), () => method.apply(self, argsFor(spec, args[1]))], own: () => ({ ...inst }) };
  };
  return exploreRaces({ mount, seed, ms, rt, hidden });
}
