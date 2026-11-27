import {first, second} from './outside';
export function read() {
  String(first);
  const keep = 1;
  const text = String(second);
  return 'old:' + text + keep;
}
