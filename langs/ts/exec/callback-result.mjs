import { types } from 'node:util';
import { broken } from '../break.mjs';

export const callbackResultsOn = () => process.env.LEAN_CALLBACK_RESULT !== 'off' && !broken('callback-result');

// Lean draws an opaque object inside an array or tuple. Verify each rendered
// leaf against the actual drawn reference before the closure can change it.
// A user object spelling the same marker or exposing an accessor is no handle.
export function indexedArguments(env, raw, shown, out) {
  if (!raw || !shown || typeof shown !== 'object') return;
  if (Object.hasOwn(shown, '$fake')) {
    const key = shown.$fake;
    if (typeof key === 'string' && /\[\d+\]/.test(key) && env.cache.get(key) === raw) out.add(key);
    return;
  }
  if (types.isProxy(raw)) return;
  for (const key of Object.keys(shown)) {
    const desc = Object.getOwnPropertyDescriptor(raw, key);
    if (desc && Object.hasOwn(desc, 'value')) indexedArguments(env, desc.value, shown[key], out);
  }
}
