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

// Keep operation names and resource identifiers. Argument values, headers, URL
// credentials and query strings are not part of the evidence the reader needs.
const TRACE_PREFIX = 8;
const FIELD_CHARS = 120;
function field(value) {
  if (typeof value !== 'string') return undefined;
  return value.slice(0, FIELD_CHARS).replace(/[\u0000-\u001f\u007f]/g,' ');
}
function requestWord(kind, event, project) {
  const name=field(event?.path), op=field(event?.op);
  const word={kind, ...(op && {op}), ...(name && {path:name})};
  const arg=event?.args?.[0];
  if (typeof arg !== 'string') return word;
  if (kind==='checkout-read' || kind==='unverified-file') {
    if (project && path.isAbsolute(arg)) {
      const rel=path.relative(project,arg);
      word.resource=field(rel==='..' || rel.startsWith('..'+path.sep) ? '<outside checkout>/'+path.basename(arg) : rel || '.');
    } else word.resource=field(arg);
  } else if ((kind==='network' || kind==='service') && /^https?:\/\//i.test(arg)) {
    try { word.resource=field(new URL(arg).origin); } catch { /* The operation still names the refused request. */ }
  }
  return word;
}

export function assessRequests(evidence) {
  const kinds={load:{},call:{}}, trace={load:[],call:[]}, omitted={load:0,call:0};
  const denied = {};
  const refuse=(phase,kind,event) => {
    denied[phase] ??= {phase,...requestWord(kind,event,evidence?.project)};
  };
  const finish=(phase) => phase
    ? {allowed:false,reason:denied[phase].kind,phase,kinds,trace,omitted,firstRefused:denied[phase]}
    : {allowed:true,kinds,trace,omitted};
  for (const at of ['load','call']) {
    const entries=at === 'call' ? callEvents(evidence?.call, evidence?.answers ?? []) : evidence?.load;
    if (!Array.isArray(entries) || entries.length>REQUEST_LIMIT) {
      // A missing/over-budget trace cannot identify the first unavailable operation.
      denied[at]={phase:at,kind:'incomplete-trace'};
      omitted[at]=null;
      return finish(at);
    }
    for (const event of entries) {
      if (!event || typeof event!=='object') {
        denied[at]={phase:at,kind:'incomplete-trace'};
        omitted[at]=null;
        return finish(at);
      }
      if (event.link) continue;
      const [ok,kind]=operation(event,evidence);
      kinds[at][kind]=(kinds[at][kind] ?? 0)+1;
      if (trace[at].length<TRACE_PREFIX) trace[at].push(requestWord(kind,event,evidence.project));
      else omitted[at]++;
      if (!ok) refuse(at,kind,event);
    }
  }
  for (const effect of evidence.acts ?? []) refuse(effect.at==='load'?'load':'call','machine-effect',effect);
  const graph=evidence.graph ?? [];
  if (!Array.isArray(graph) || graph.length>REQUEST_LIMIT) refuse('call','unobserved-surface');
  else {
    const index=graph.findIndex(note => typeof note !== 'string' || /^names |\bis read without a trap \(|^the reach not read whole/.test(note));
    if (index!==-1) refuse('call','unobserved-surface',{op:'read',path:graph[index]});
  }
  if (evidence.pending) refuse('call','pending-work');
  if (evidence.opaque) refuse('load','unobserved-dependency',{op:'load',path:evidence.opaqueModule});
  return finish(denied.load?'load':denied.call?'call':null);
}
