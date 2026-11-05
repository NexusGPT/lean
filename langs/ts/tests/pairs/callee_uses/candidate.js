// lane w9cl5: units of a JavaScript file whose untyped parameters are tested only inside the same-file functions they are
// handed to (design/w9cl5-callee-uses.md)

// the stack a value holds, when it is text: the field is read into a local by assignment, the local tested
function stackOf(e) {
  let s;
  try {
    s = e.stack;
  } catch {
    // a getter that throws: no stack
  }
  if (s) {
    if (typeof s === 'string') return s;
  }
  return null;
}

// the first two characters of err's stack
export function stackLine(err) {
  const s = stackOf(err);
  if (s === null) return '[no stack]';
  return s.length > 2 ? s.slice(0, 1) : s;
}

// a numeric code, two callees below the unit
function codeOf(r) {
  return typeof r.code === 'number' && r.code > 0 ? r.code : -1;
}
function statusOf(r) {
  return codeOf(r);
}

export function deepLine(res) {
  const c = statusOf(res);
  if (c < 0) return 'none';
  return 'code ' + Math.floor(c + 1);
}

// one callee handed each parameter in turn
function textOf(o) {
  return typeof o.text === 'string' && o.text.length > 3 ? o.text : null;
}

export function secondLine(a, b) {
  const x = textOf(a);
  const y = textOf(b);
  if (x === null || y === null) return '';
  return x + y.slice(1, 2);
}
