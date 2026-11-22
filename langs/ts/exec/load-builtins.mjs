// (m-merge-lean, design/load-builtin-answers.md) The builtin value calls a module may make while it loads whose answer a
// written test restates before it imports the unit: pure reads of the host (no write, no network, no process started), each
// answered by lean's behavioural model of the builtin as a plain value (exec/fakes). A counted table: the deciding code
// (new-unit.mjs loadAsk, new-test.mjs stubsOf) names no builtin; langs/ts/toolcount.mjs counts its entries.
export const LOAD_BUILTIN_VALUES = {
  'node:os': ['homedir', 'tmpdir', 'hostname', 'platform', 'type', 'arch', 'release', 'endianness'],
  os: ['homedir', 'tmpdir', 'hostname', 'platform', 'type', 'arch', 'release', 'endianness'],
  process: ['cwd'],
};
// the table's entry for a traced path (`module:<spec>.<member>`), or null
export function loadBuiltinOf(path) {
  for (const [spec, members] of Object.entries(LOAD_BUILTIN_VALUES)) {
    const head = `module:${spec}.`;
    if (typeof path === 'string' && path.startsWith(head) && members.includes(path.slice(head.length))) return { spec, member: path.slice(head.length) };
  }
  return null;
}
// the module object a written test sets the member on: the global object's own for a host global, the builtin's otherwise
export const HOST_GLOBAL_SPECS = new Set(['process']);
