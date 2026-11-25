import { types } from 'node:util';
import { ts, topLevelFunctions } from '../common.mjs';

// A callback can leave its registration under a different public name. Match
// the actual function once per load, inspecting only declared own data slots.
export function publicCall(reading, unit, limit) {
  const u = topLevelFunctions(reading.sf).get(unit);
  if (!u?.fn?.body) return null;
  const common = { start:u.fn.body.getStart(reading.sf), end:u.fn.body.end };
  if (u.form === 'export-const') return { ...common, binding:u.binding, member:u.method };
  if (u.form !== 'callback' || u.enclosingUnit) return null;
  let decl = u.fn;
  while (decl && !ts.isVariableDeclaration(decl)) decl = decl.parent;
  if (!decl || !ts.isIdentifier(decl.name) || !ts.isVariableDeclarationList(decl.parent) ||
      !(decl.parent.flags & ts.NodeFlags.Const) || decl.parent.parent.parent !== reading.sf ||
      !decl.parent.parent.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) return null;
  const fields = reading.checker.getPropertiesOfType(reading.checker.getTypeAtLocation(decl.name));
  if (fields.length > limit) return null;
  return { ...common, binding:decl.name.text, fields:fields.map(p => p.getName()) };
}

export function observedCall(plan, loaded, env, unit) {
  if (!plan?.fields) return plan;
  if (loaded.fakes?.length || loaded.loadTrace?.length || env.machineActs?.length || env.pending.length) return null;
  const captured = env.callbackUnits?.get(loaded.exports)?.units.get(unit);
  if (captured?.instances.length !== 1 || captured.inBody) return null;
  const fn = captured.instances[0], root = loaded.exports[plan.binding];
  if (root === fn) return { binding:plan.binding, start:plan.start, end:plan.end };
  if (!root || !['object','function'].includes(typeof root) || types.isProxy(root)) return null;
  for (const member of plan.fields) {
    if (!/^[A-Za-z_$][\w$]*$/.test(member)) continue;
    const desc = Object.getOwnPropertyDescriptor(root, member);
    if (desc && Object.hasOwn(desc, 'value') && desc.value === fn) return { binding:plan.binding, member, start:plan.start, end:plan.end };
  }
  return null;
}
