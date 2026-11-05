// the unit's file: three module bindings set at load from the environment (the walk's first three entries), and a call
// into hub.ts, whose own binding the walk must read a new file to note
import { hubUrl } from './hub';

let port = process.env.CLIENT_PORT ?? '8080';
let token = process.env.CLIENT_TOKEN ?? '';
let retries = process.env.CLIENT_RETRIES ?? '3';

export function describeTarget(name: string): string {
  const base = `${name}:${port}`;
  const auth = token.length > 0 ? 'auth' : 'open';
  return `${hubUrl(base)} ${auth} x${retries}`;
}
