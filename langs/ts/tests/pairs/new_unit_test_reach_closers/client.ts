// (lane w9ei) the unit's file: three module bindings set at load from the environment (the walk's first three entries,
// each answered by a stub at load), and a call into hub.ts, a file the walk had not read when it found them
import { hubUrl } from './hub';

let port = process.env.CLIENT_PORT ?? '8080';
let token = process.env.CLIENT_TOKEN ?? '';
let retries = process.env.CLIENT_RETRIES ?? '3';

export function describeTarget(name: string): string {
  const base = `${name}:${port}`;
  const auth = token.length > 0 ? 'auth' : 'open';
  return `${hubUrl(base)} ${auth} x${retries}`;
}
