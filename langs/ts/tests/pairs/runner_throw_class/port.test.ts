import { describe, it, expect } from 'vitest';
import { parsePort } from './port';

describe('parsePort', () => {
  it('reads a port', () => { expect(parsePort('80')).toBe(80); });
  it('refuses a port past the range', () => { expect(() => parsePort('70000')).toThrow(TypeError); });
  it('refuses a negative port', () => { expect(() => parsePort('-1')).toThrow(RangeError); });
  it('refuses a word', () => { expect(() => parsePort('80')).toThrow(TypeError); });
});
