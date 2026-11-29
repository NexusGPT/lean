'use strict';
// the feeder of parent.js, except that its stop action itself waits: it marks the feed dropped and then waits for the
// feed to confirm, which nothing here ever does; so neither version's promise settles once the stop is raised, and the
// two differ only in what the stop did before the wait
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
    if (failed) bad(why); else ok();
  }
  function endWith(action, failed, why) {
    if (ending === true) return;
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
    endWith(() => {
      if (!keepSource) src[kSlot].phase = 'dropped';
      const confirmed = [];
      return new Promise((done) => { confirmed.push(done); });
    }, true, stop.why);
    return result;
  }
  return result;
}
module.exports = { feedInto, kTag, kSlot };
