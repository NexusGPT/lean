import { ts, topLevelFunctions } from '../common.mjs';

// Only capture a top-level constant initialized directly from a named import
// or a direct call of it. Arguments are evaluated once in their original
// position. The private locals never wrap or replace the imported function.
export function loadSites(sf, src, limit) {
  const imports = new Map();
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || st.importClause?.isTypeOnly) continue;
    const bindings = st.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) for (const item of bindings.elements) {
      if (!item.isTypeOnly) imports.set(item.name.text, { spec: st.moduleSpecifier.text, name: (item.propertyName ?? item.name).text });
    }
  }
  if (!imports.size) return null;
  let prefix = '__lean_load_arg';
  while (src.includes(prefix)) prefix += '_';
  const sites = [], captures = new Map();
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st) || !(st.declarationList.flags & ts.NodeFlags.Const)) continue;
    for (const d of st.declarationList.declarations) {
      const init = d.initializer;
      if (!init || !ts.isIdentifier(d.name)) continue;
      const call = ts.isCallExpression(init);
      const fn = call ? init.expression : init;
      if (!ts.isIdentifier(fn) || !imports.has(fn.text) || init.questionDotToken) continue;
      const args = call ? [...init.arguments] : [];
      if (args.length > limit || args.some(a => !(ts.isIdentifier(a) || ts.isStringLiteral(a) ||
          ts.isNumericLiteral(a) || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(a.kind)))) continue;
      if (sites.length === limit) return null;
      const slots = args.map(a => {
        const name = prefix + captures.size;
        captures.set(a.getStart(sf), name);
        return name;
      });
      sites.push({ ...imports.get(fn.text), binding: d.name.text, operation: call ? 'call' : 'import', slots });
    }
  }
  // A direct named import is already a live binding. Read it from the linked
  // namespace, without adding an import that the compiler would have erased.
  if (!sites.length) {
    const used = new Set();
    const visit = node => {
      if (ts.isTypeNode(node) || ts.isImportDeclaration(node)) return;
      if (ts.isIdentifier(node) && imports.has(node.text)) used.add(node.text);
      ts.forEachChild(node, visit);
    };
    for (const st of sf.statements) visit(st);
    if (used.size > limit) return null;
    for (const binding of used) {
      sites.push({ ...imports.get(binding), binding, operation: 'named-import', slots: [] });
    }
  }
  if (!sites.length) return null;
  const marks = context => root => {
    const visit = n => {
      const slot = captures.get(n.getStart(root));
      if (slot && ts.isExpression(n)) return context.factory.createAssignment(context.factory.createIdentifier(slot), n);
      return ts.visitEachChild(n, visit, context);
    };
    return ts.visitEachChild(root, visit, context);
  };
  return { sites, marks, locals: [...captures.values()] };
}

function scalar(v) {
  return v === null || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 256) ||
    (typeof v === 'number' && Number.isFinite(v) && !Object.is(v, -0));
}

// Validate the recorded evidence again at the point that chooses the retry.
export function matchesLoadRequest(binding, site) {
  const observed = value => scalar(value) || (value && typeof value === 'object' &&
    Object.keys(value).length === 1 && typeof value.export === 'string' && value.export.length > 0);
  return !!binding && !!site && binding.binding === site.binding && binding.module === site.module &&
    binding.member === site.member && binding.operation === site.operation &&
    typeof site.entry === 'string' && site.entry.length > 0 && Array.isArray(site.inputs) &&
    (site.operation === 'call' || (['import', 'named-import'].includes(site.operation) && !site.inputs.length)) &&
    site.inputs.every(observed) && observed(site.result);
}

// Only the successful installed edge in THIS evaluation can identify a
// reference. A structurally identical object has no matching export.
export function readLoadWorld(mod, edges) {
  if (!mod?.leanLoadSites || !edges?.size || mod.status !== 'evaluated') return [];
  const read = mod.namespace[mod.leanUnitSlot];
  if (typeof read !== 'function') return [];
  const data = read('load-world');
  const out = [];
  for (const [i, site] of mod.leanLoadSites.entries()) {
    const dep = edges.get(site.spec);
    if (dep?.status !== 'evaluated' || !dep.leanInstallEntry) {
      if (site.operation === 'named-import') continue;
      return [];
    }
    const inputs = [];
    const witness = v => {
      if (scalar(v)) return v;
      if (v === undefined || (typeof v !== 'object' && typeof v !== 'function')) return undefined;
      for (const name of Object.getOwnPropertyNames(dep.namespace)) {
        if (name !== 'default' && dep.namespace[name] === v) return { export: name };
      }
    };
    for (let j = 0; j < site.slots.length; j++) {
      const value = witness(data[i][j + 1]);
      if (value === undefined) return [];
      inputs.push(value);
    }
    const result = witness(site.operation === 'named-import' ? dep.namespace[site.name] : data[i][0]);
    if (result === undefined) return [];
    out.push({ binding: site.binding, module: site.spec, entry: dep.leanInstallEntry, member: site.name, operation: site.operation, inputs, result });
  }
  return out;
}

// The request only schedules another attempt. It carries no asserted value.
export function requestedBindings(reading, unit, fakes, limit) {
  const {sf, checker} = reading;
  const target = topLevelFunctions(sf).get(unit)?.fn;
  if (!target?.body || !fakes.size) return [];
  const sites = loadSites(sf, sf.text, limit)?.sites;
  if (!sites) return [];
  const used = new Set();
  const visit = node => {
    if (ts.isIdentifier(node)) {
      const sym = checker.getSymbolAtLocation(node);
      const decl = sym?.valueDeclaration;
      if (sym?.declarations?.some(ts.isImportSpecifier)) used.add(node.text);
      if (decl && ts.isVariableDeclaration(decl) && decl.parent.parent.parent === sf) used.add(decl.name.getText(sf));
    }
    if (!ts.isFunctionLike(node)) ts.forEachChild(node, visit);
  };
  visit(target.body);
  return sites.filter(s => fakes.has(s.spec) && used.has(s.binding))
    .map(s => ({binding:s.binding, module:s.spec, member:s.name, operation:s.operation}));
}
