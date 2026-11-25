import { prepare } from 'adapter';
const root = prepare({host: process});
export class Box {
  label(key: string) { return root === key ? 3 : 8; }
}
