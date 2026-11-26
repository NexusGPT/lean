function isData(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
const signature = 'v2';
export function decode(value: unknown): string {
  if (!isData(value)) throw new Error('record required');
  if (value.version !== signature || typeof value.label !== 'string') throw new Error('invalid record');
  if (!/^[a-z]+$/.test(value.label)) throw new Error('invalid text');
  return value.label + '!';
}
type Fields = Record<string, unknown>;
function parts(input: Fields) {
  const {left, right} = input;
  if (typeof left !== 'string' || typeof right !== 'string') throw new Error('invalid parts');
  return left + ':' + right;
}
function field(input: Fields) {
  if (typeof input.code !== 'string') throw new Error('invalid code');
  return input.code;
}
export function pair(input: Fields) { return parts(input); }
export function single(input: Fields) { return field(input); }
export function incompatible(input: {code: number}) { return field(input); }
