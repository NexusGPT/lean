// node:net called by the unit itself: isIP touches no world, so it is Node's own in lean's run and in the test (lane hs-newunit-world2)
import { isIP } from 'node:net';

export function isAddress(s: string): boolean {
  return isIP(s) !== 0;
}
