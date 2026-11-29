'use strict';
// a feeder that refuses what holds no symbol-keyed tag, then, when its stop signal is already raised, stops: it waits
// for the sink's queue only while the sink is still open, and otherwise runs the stop action at once; it answers a
// promise only the stop settles (the feeding loop itself never ends here)
const kTag = Symbol('kTag');
const kSlot = Symbol('kSlot');

function feedInto(src, sink, keepSource, stop) {
  if (src?.[kTag] !== 'Feed') return Promise.reject(new TypeError('not a feed'));
  if (sink?.[kTag] !== 'Sink') return Promise.reject(new TypeError('not a sink'));
  if (stop !== undefined && (stop === null || typeof stop !== 'object' || !('raised' in stop))) {
    return Promise.reject(new TypeError('not a stop'));
  }
  let ok, bad;
  const result = new Promise((a, b) => { ok = a; bad = b; });
  let ending = false;
  function settle(failed, why) {
    sink[kSlot].holder = undefined;
    if (failed) bad(why); else ok();
  }
  function endWith(action, failed, why) {
    if (ending) return;
    ending = true;
    if (sink[kSlot].phase === 'open' && !sink[kSlot].shutting) {
      Promise.resolve(sink[kSlot].drained).then(run, (e) => settle(true, e));
      return;
    }
    run();

    function run() {
      Promise.resolve(action()).then(() => settle(failed, why), (e) => settle(true, e));
    }
  }
  if (stop !== undefined && stop.raised) {
    endWith(() => { if (!keepSource) src[kSlot].phase = 'dropped'; }, true, stop.why);
    return result;
  }
  return result;
}
module.exports = { feedInto, kTag, kSlot };
