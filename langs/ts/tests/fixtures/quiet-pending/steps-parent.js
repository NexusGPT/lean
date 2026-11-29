'use strict';
// a relay whose raised stop runs two stop steps: stop the sink when it is still open (a stop that waits on the sink's
// own machinery, which never answers here), and drop the source when it still flows; it waits for the sink's queue
// first only while the sink is open and not closing, otherwise it runs the steps at once; its promise settles once the
// steps did and both ends are let go
const kTag = Symbol('kTag');
const kSlot = Symbol('kSlot');

function stopSink(sink, why) {
  sink[kSlot].phase = 'stopping';
  sink[kSlot].why = why;
  return new Promise((done) => { sink[kSlot].onStopped = done; });
}
function dropSource(src, why) {
  src[kSlot].phase = 'dropped';
  src[kSlot].why = why;
  return Promise.resolve();
}

function relayInto(src, sink, keepSink, keepSource, stop) {
  if (src?.[kTag] !== 'Source') return Promise.reject(new TypeError('not a source'));
  if (sink?.[kTag] !== 'Sink') return Promise.reject(new TypeError('not a sink'));
  if (stop !== undefined && (stop === null || typeof stop !== 'object' || !('raised' in stop))) {
    return Promise.reject(new TypeError('not a stop'));
  }
  let ok, bad;
  const result = new Promise((a, b) => { ok = a; bad = b; });
  let ending = false;
  function letGo(failed, why) {
    sink[kSlot].holder = undefined;
    src[kSlot].holder = undefined;
    if (failed) bad(why); else ok();
  }
  function endWith(action, failed, why) {
    if (ending) return;
    ending = true;
    if (sink[kSlot].phase === 'open' && sink[kSlot].closing === undefined) {
      Promise.resolve(sink[kSlot].queued).then(run, (e) => letGo(true, e));
      return;
    }
    run();

    function run() {
      Promise.resolve(action()).then(() => letGo(failed, why), (e) => letGo(true, e));
    }
  }
  if (stop !== undefined && stop.raised) {
    const steps = [];
    if (!keepSink) steps.push(() => (sink[kSlot].phase === 'open' ? stopSink(sink, stop.why) : Promise.resolve()));
    if (!keepSource) steps.push(() => (src[kSlot].phase === 'flowing' ? dropSource(src, stop.why) : Promise.resolve()));
    endWith(() => Promise.all(steps.map((s) => s())), true, stop.why);
    return result;
  }
  return result;
}
module.exports = { relayInto, kTag, kSlot };
