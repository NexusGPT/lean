// (lane m-hard-ask-host-closed, design/run-settings.md) the run says its settings: read ONCE, when this module loads (each
// lean process imports it before any code under check runs), from the process itself:
// - hostRealmClosed: the host realm makes no code from text (exec/closed-host.mjs hostRealmClosed);
// - switches: every switch name of lean that is set (the environment table of 22 Nov, class switch), with its value;
// - testOnly: every test-only name present (class test-only), with its value;
// - operator: every operator setting present that can change a verdict or a row's words (class operator, `yes`), with its value.
// A row made in a process where a test-only name is present, or where the host realm is open, carries settingsMark
// ({ testOnly: [names], hostRealmOpen: true }), the mark the checker refuses. LEAN_BREAK=run-settings: no record and no mark.
import { hostRealmClosed } from './closed-host.mjs';
import { broken } from '../break.mjs';
export const SWITCH_NAMES = ['LEAN_ADDED_SOURCES', 'LEAN_BREAK', 'LEAN_CACHE', 'LEAN_CHANGED', 'LEAN_COMPILED_GRAPH_VERIFY', 'LEAN_FAITHFUL_STRICT', 'LEAN_FAKES', 'LEAN_FP_CROSS', 'LEAN_INSTALLED_PACKAGES', 'LEAN_LATE_SKIP', 'LEAN_LIBRARY_FAKES', 'LEAN_NET', 'LEAN_NEW_UNIT_OBSERVE', 'LEAN_PIN', 'LEAN_PROVISIONAL_VARIANT', 'LEAN_REACH', 'LEAN_REAL_ATTEMPT', 'LEAN_SEARCH', 'LEAN_SEARCH_BREAK', 'LEAN_WITHDRAW', 'LEAN_WITNESS_KEEP_UNREPLAYABLE', 'LEAN_WORLD', 'LEAN_WORLD_SEARCH'];
export const TEST_ONLY_NAMES = ['LEAN_BREAK_TRACE', 'LEAN_DECORATOR_FIXTURES', 'LEAN_DECORATOR_TABLE', 'LEAN_HELD_TEST', 'LEAN_HUNK_DEBUG', 'LEAN_LEDGER_TEST_FAULT', 'LEAN_LIBRARY_CASES', 'LEAN_MEM_PROBE', 'LEAN_MEM_SNAPSHOT', 'LEAN_MEM_TRACE', 'LEAN_MEM_TRACE_EVERY', 'LEAN_PHASE_CLOCK', 'LEAN_PHASE_KEEPS_TEST', 'LEAN_RECORD_CPU', 'LEAN_RUNNER_DEBUG', 'LEAN_RUNNER_DEBUG_SECONDS', 'LEAN_SEARCH_LOG', 'LEAN_TEST_CLOCK_CUT', 'LEAN_TEST_INJECT', 'LEAN_UNIT_TRACE', 'LEAN_WORKER_CRASH_TEST'];
export const OPERATOR_NAMES = ['LEAN_BUILT_WAIT_SECONDS', 'LEAN_CPU_BASELINE', 'LEAN_HEAP_WORK', 'LEAN_LIBRARY_TABLE', 'LEAN_READING_STORE', 'LEAN_REAL_CPU_SECONDS', 'LEAN_RECORDED_CALLS', 'LEAN_RECORD_MAX_FILE_BYTES', 'LEAN_STALL_SECONDS', 'LEAN_TYPED_CHECK_CHARS', 'LEAN_WORKER_HEAP_MB', 'LEAN_Z3', 'NODE_OPTIONS', 'PATH'];
const present = (names) => Object.fromEntries(names.filter((k) => Object.hasOwn(process.env, k) && process.env[k] !== '').map((k) => [k, process.env[k]])); // an empty value is no setting (lean's readers take '' as unset)
export const RUN_SETTINGS = Object.freeze({ readAt: 'the process start (exec/run-settings.mjs loaded)', hostRealmClosed: hostRealmClosed(), switches: Object.freeze(present(SWITCH_NAMES)), testOnly: Object.freeze(present(TEST_ONLY_NAMES)), operator: Object.freeze(present(OPERATOR_NAMES)) });
export const settingsOn = () => !broken('run-settings');
// the mark of a row made in this process (null: none), joined with a lane B result's own word that its process was open
export function settingsMark(laneBOpen = false) {
  if (!settingsOn()) return null;
  const t = Object.keys(RUN_SETTINGS.testOnly), open = !RUN_SETTINGS.hostRealmClosed || !!laneBOpen;
  return t.length || open ? { ...(t.length ? { testOnly: t } : {}), ...(open ? { hostRealmOpen: true } : {}) } : null;
}
