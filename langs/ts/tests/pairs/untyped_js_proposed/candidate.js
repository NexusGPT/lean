// lane w9cl: units of a JavaScript file whose parameters declare no type (design/w9cl-untyped-js-parameter.md)

// two property reads of data, multiplied: { width: number; height: number }
export function area(data) {
  return data.width * data.height;
}

// a method called on data: { format: (a0: unknown) => unknown }
export function summary(data) {
  return 'value ' + data.format(2);
}

// data compared with a number and given a number method: number
export function cap(data) {
  if (data > 100) return '100+';
  return data.toFixed(1);
}

// passed from a caller in this file whose JSDoc types the argument: string
export function badge(name) {
  return '[' + name.trim() + ']';
}

/** @param {string} title */
export function heading(title) {
  return badge(title);
}

// data never read: no type is proposed, the parameter stays any
export function constant(data) {
  return 7;
}
