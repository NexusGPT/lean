// The bytes a texel takes in a format: one case per named format constant
import { RGBAFormat, RedFormat, DepthFormat } from './formats';

export function texelBytes(format: number): number {
  switch (format) {
    case RGBAFormat: return 4;
    case RedFormat: return 1;
    case DepthFormat: return 2;
    default: return 0;
  }
}
