import {first, second} from './outside';
export function read() {
  String(first);
  const pad = 2;
  const keep = 1;
  const pad2 = 3;
  const text = String(second);
  const pad3 = 4;
  return 'old:' + text + keep;
}
