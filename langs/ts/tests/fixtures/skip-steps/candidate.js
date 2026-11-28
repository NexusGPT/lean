'use strict';
// a relay that refuses what is not a source and a sink (tested through a symbol-keyed brand), then waits for its sink
// unless the sink's own state says closing; the version pair differs only in what it answers once the sink is closing
const kBrand = Symbol('kBrand');
const kInner = Symbol('kInner');

async function relay(src, dst) {
  if (src?.[kBrand] !== 'source') throw new TypeError('no source');
  if (dst?.[kBrand] !== 'sink') throw new TypeError('no sink');
  if (dst[kInner].mode !== 'closing') await new Promise(() => {});
  return 'closed by ' + src[kBrand];
}
module.exports = { relay, kBrand, kInner };
