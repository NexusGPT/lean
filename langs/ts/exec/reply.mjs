// The lane B worker's reply (exec/worker.mjs): the unit's result over the IPC channel to the process that holds the
// bound (run.mjs runPair). The channel writes a message as one JSON string, and V8's longest string is about 512 MB: a
// result past it threw RangeError inside process.send, the worker's late hook exited 1, and a unit with a verdict was ASK
// "the lane B worker exited (code 1) before a verdict" (gemini-cli#27234 describe('readPathFromWorkspace')#1: 8
// witnesses of 89 MB each, its record 45 MB and its two observations 22 MB each).
// (lane hs-load-rest2, design/hs-load-rest2.md) a result the channel cannot carry is sent with every witness past the
// first in the form its readers read of it (check.mjs's certificate and pr.mjs's rows: input, args, where, through,
// patch), the first whole, and the bound says so; one that still cannot be carried is ASK naming the channel's bound,
// never a crash. A result the channel carries is sent as it is. LEAN_BREAK=hs-reply-bound: sent whole, as before
import { broken } from '../break.mjs';

const tooLong = (e) => e instanceof RangeError && /string length/i.test(String(e.message));
export const witnessForm = (w) => (w && typeof w === 'object' ? { input: w.input, args: w.args, where: w.where, ...(w.recipeData ? { recipeData: w.recipeData } : {}), ...(w.programData ? { programData: w.programData } : {}), ...(w.through ? { through: w.through } : {}), ...(Array.isArray(w.patch) ? { patch: w.patch, patchSummary: w.patchSummary } : {}) } : w);
export function formsPastFirst(result) {
  if (!Array.isArray(result?.witnesses) || result.witnesses.length < 2) return null;
  const n = result.witnesses.length - 1;
  return { ...result, witnesses: [result.witnesses[0], ...result.witnesses.slice(1).map(witnessForm)], bound: { ...(result.bound ?? {}), reply: `the result passed the longest message the worker's channel carries: the ${n} witness(es) past the first are sent in their form (input, args, where), without their observations and records` } };
}
// send(message): the channel's send (process.send's first argument); throws as process.send throws
export function sendResult(send, result, drained = false) {
  if (broken('hs-reply-bound')) return send({ result, drained });
  try { return send({ result, drained }); } catch (e) { if (!tooLong(e)) throw e; }
  const forms = formsPastFirst(result);
  if (forms) { try { return send({ result: forms, drained }); } catch (e) { if (!tooLong(e)) throw e; } }
  return send({ result: { verdict: 'ASK', unit: result?.unit, reason: `harness: lane B's result (${result?.verdict ?? 'no verdict'}) passed the longest message the worker's channel carries, ${forms ? 'its witnesses past the first in their form too' : 'and it holds no witness past the first to send in its form'}` }, drained });
}
