// (lane m-hard-ask-host-closed, design/run-settings.md) the run says its settings: read ONCE, when this module loads (each
// lean process imports it before any code under check runs), from the process itself:
// - hostRealmClosed: the host realm makes no code from text (exec/closed-host.mjs hostRealmClosed);
// - switches: every switch name of lean that is set (the environment table of 22 Nov, class switch), with its value;
// - testOnly: every test-only name present (class test-only) that can change a verdict or a row's words (`changesVerdict`),
//   with its value: a debugging aid that cannot (a trace, a log, a probe of memory) is neither recorded nor a mark, so a row
//   is the same with and without it (the repair of 22 Nov; tests/break-trace.mjs);
// - operator: every operator setting present that can change a verdict or a row's words (class operator, `yes`), with its value.
// A row made in a process where a test-only name is present, or where the host realm is open, carries settingsMark
// ({ testOnly: [names], hostRealmOpen: true }), the mark the checker refuses. LEAN_BREAK=run-settings: no record and no mark.
import { hostRealmClosed } from './closed-host.mjs';
import { broken } from '../break.mjs';
import { readFileSync } from 'node:fs';
// the names and their classes: ONE file the checker reads too (exec/env-names.json; tests/env-names.mjs keeps it whole)
export const ENV_NAMES = JSON.parse(readFileSync(new URL('./env-names.json', import.meta.url), 'utf8')).names;
const ofClass = (cls, verdictOnly = false) => Object.keys(ENV_NAMES).filter((k) => ENV_NAMES[k].class === cls && (!verdictOnly || ENV_NAMES[k].changesVerdict)).sort();
export const SWITCH_NAMES = ofClass('switch'), TEST_ONLY_NAMES = ofClass('testOnly'), OPERATOR_NAMES = ofClass('operator', true);
// (lane m-merge-lean-key-names, the lead's ruling of 23 Nov) every name that can change a verdict or a row's words enters
// the key of every cached result by its value (a folder by its path: the checker's store path holds its identity), unset
// as unset; a name the file marks notKeyed (with its reason) is left out. Read at the moment the key is made.
// LEAN_BREAK=key-names: none (the keys as before)
export const VERDICT_KEY_NAMES = Object.keys(ENV_NAMES).filter((k) => ENV_NAMES[k].changesVerdict && !ENV_NAMES[k].notKeyed).sort();
export const verdictSettings = () => (broken('key-names') ? null : Object.fromEntries(VERDICT_KEY_NAMES.filter((k) => process.env[k] !== undefined && process.env[k] !== '').map((k) => [k, process.env[k]])));
const present = (names) => Object.fromEntries(names.filter((k) => Object.hasOwn(process.env, k) && process.env[k] !== '').map((k) => [k, process.env[k]])); // an empty value is no setting (lean's readers take '' as unset)
export const RUN_SETTINGS = Object.freeze({ readAt: 'the process start (exec/run-settings.mjs loaded)', hostRealmClosed: hostRealmClosed(), switches: Object.freeze(present(SWITCH_NAMES)), testOnly: Object.freeze(present(TEST_ONLY_NAMES.filter((k) => ENV_NAMES[k].changesVerdict))), operator: Object.freeze(present(OPERATOR_NAMES)) });
export const settingsOn = () => !broken('run-settings');
// the mark of a row made in this process (null: none), joined with a lane B result's own word that its process was open
export function settingsMark(laneBOpen = false) {
  if (!settingsOn()) return null;
  const t = Object.keys(RUN_SETTINGS.testOnly), open = !RUN_SETTINGS.hostRealmClosed || !!laneBOpen;
  return t.length || open ? { ...(t.length ? { testOnly: t } : {}), ...(open ? { hostRealmOpen: true } : {}) } : null;
}
