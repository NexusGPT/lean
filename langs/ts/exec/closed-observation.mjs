// Classify recorded operations, never the spelling of a dependency or a unit.
// A trace through an opaque implementation is not evidence of its real effects.
import fs from 'node:fs';
import path from 'node:path';
import {loadBuiltinOf} from './load-builtins.mjs';
import {pathKind} from './world.mjs';

export const REQUEST_LIMIT = 256;

// The runner freezes ordinary finite data and undefined. Other rendered
// tokens can be printed by an old observed test but cannot be frozen.
export function frozenData(value, state = {objects:0}, depth = 0) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
  if (typeof value === 'number') return Number.isFinite(value) && !Object.is(value,-0);
  if (!value || typeof value !== 'object' || depth > 8) return false;
  const keys = Object.keys(value);
  if (keys.length === 1 && value.$undefined === true) return true;
  if (++state.objects > 128 || keys.length > 128) return false;
  return keys.every(k => !k.startsWith('$') && k !== '__proto__' && frozenData(value[k],state,depth+1));
}

const HOST_REQUESTS = [
  ['unstable-source', /^(?:node:)?(?:os\.tmpdir|process\.env\.(?:TMPDIR|TEMP|TMP))$/],
  ['unstable-source', /^(?:Date(?:\.now)?|new Date|performance\.now|Math\.random|(?:node:)?process\.(?:pid|ppid|hrtime|uptime)|(?:node:)?crypto\.(?:random\w*|getRandomValues))(?:$|[.(#])/],
  ['service', /^(?:node:)?(?:net|tls|dgram)\.(?:connect|createConnection|createServer|createSocket)(?:$|[.(#])/],
  ['network', /^(?:fetch|WebSocket|EventSource|XMLHttpRequest|(?:node:)?(?:https?|http2|net|tls|dgram|dns))(?:$|[.(#/])/],
  ['human-input', /^(?:(?:node:)?(?:process\.stdin|readline)|prompt|confirm)(?:$|[.(#/])/],
  ['page', /^(?:window|document|navigator|localStorage|sessionStorage)(?:$|[.(#])/],
  ['timer', /^(?:setTimeout|clearTimeout|setInterval|clearInterval|setImmediate|clearImmediate|queueMicrotask)$/],
  ['output', /^console\.(?:log|warn|error|debug|info)$/],
  ['environment', /^(?:node:)?process\.env(?:\.[A-Za-z_][A-Za-z0-9_]*)?$/],
];
const PAGE_READ = /^(?:document\.(?:title|readyState|documentElement\.(?:nodeName|textContent))|window\.document\.title)$/;
const READ = /^(?:node:)?fs(?:\/promises|\.promises)?\.(?:readFile|stat|lstat|readdir|access|realpath|exists)(?:Sync)?$/;
const PURE_PATH = /^(?:node:)?path(?:\.(?:posix|win32))?\.(?:join|normalize|basename|dirname|extname|isAbsolute|parse|format|relative|resolve)$/;

function inside(root, name) {
  if (typeof name !== 'string' || !root || name.includes('\0')) return false;
  const contained = (base, target) => {
    const rel = path.relative(base, target);
    return !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..'+path.sep) && !rel.split(path.sep).includes('.git');
  };
  try {
    const file = path.resolve(root, name);
    return contained(root, file) && contained(fs.realpathSync(root), fs.realpathSync(file));
  } catch { return false; }
}

function operation(entry, evidence) {
  const {op, path:p} = entry;
  if (typeof p !== 'string' || typeof op !== 'string') return [false,'unknown-request'];
  const target=p.replace(/^(?:module:|global:)/,'');
  for (const [word, pattern] of HOST_REQUESTS) if (pattern.test(target)) {
    if (word==='page' && evidence.page && op==='get' && PAGE_READ.test(target)) return [true,'runner-page-read'];
    const available = ['output','environment','timer'].includes(word) && ['get','call','fire'].includes(op);
    return [available,word];
  }
  if (READ.test(target)) {
    if (op==='get') return [true,'file-operation'];
    return op==='call' && inside(evidence.project, entry.args?.[0]) ? [true,'checkout-read'] : [false,'unverified-file'];
  }
  if (PURE_PATH.test(target) || loadBuiltinOf(p)) return [['get','call'].includes(op),'host-value'];
  const link=pathKind(p);
  if (link?.kind==='package' && evidence.real?.includes(link.name) && ['get','call','new'].includes(op)) return [true,'installed-dependency'];
  return [false, link?.kind==='package' ? 'opaque-dependency' : link?.kind==='input' ? 'opaque-input' : 'unclassified-operation'];
}

// Answers and requests are kept independently by the draw. Count a matching
// event once. An answer without a request still has to pass the same gate.
function callEvents(call, answers) {
  if (!Array.isArray(call) || !Array.isArray(answers) ||
      call.length > REQUEST_LIMIT || answers.length > REQUEST_LIMIT) return null;
  const events = [...call];
  const pending = new Map();
  const keyOf = event => JSON.stringify([event?.op, event?.path]);
  for (const event of call) {
    const key = keyOf(event);
    if (!pending.has(key)) pending.set(key, {entries:[], next:0});
    pending.get(key).entries.push(event);
  }
  for (const answer of answers) {
    const group = pending.get(keyOf(answer));
    const matched = group?.entries[group.next++];
    const args = answer?.args ?? answer?.shown?.args;
    if (!matched || (args && JSON.stringify(args) !== JSON.stringify(matched.args)))
      events.push(answer && {...answer, args});
  }
  return events;
}

export function assessRequests(evidence) {
  const kinds={load:{},call:{}};
  const denied = {};
  for (const at of ['load','call']) {
    const entries=at === 'call' ? callEvents(evidence?.call, evidence?.answers ?? []) : evidence?.load;
    if (!Array.isArray(entries) || entries.length>REQUEST_LIMIT) return {allowed:false,reason:'incomplete-trace',phase:at,kinds};
    for (const event of entries) {
      if (!event || typeof event!=='object') return {allowed:false,reason:'incomplete-trace',phase:at,kinds};
      if (event.link) continue;
      const [ok,word]=operation(event,evidence);
      kinds[at][word]=(kinds[at][word] ?? 0)+1;
      if (!ok) denied[at] ??= word;
    }
  }
  for (const effect of evidence.acts ?? []) denied[effect.at === 'load' ? 'load' : 'call'] ??= 'machine-effect';
  // The declaration walk also reports bindings seen without a runtime trap.
  // A missing operation cannot prove which real interface a runner supplies.
  const graph = evidence.graph ?? [];
  if (!Array.isArray(graph) || graph.length > REQUEST_LIMIT ||
      graph.some(note => typeof note !== 'string' || /^names |\bis read without a trap \(|^the reach not read whole/.test(note))) {
    denied.call ??= 'unobserved-surface';
  }
  if (evidence.pending) denied.call ??= 'pending-work';
  if (evidence.opaque) denied.load ??= 'unobserved-dependency';
  const phase = denied.load ? 'load' : denied.call ? 'call' : null;
  return {allowed:!phase, ...(phase ? {reason:denied[phase],phase} : {}), kinds};
}
