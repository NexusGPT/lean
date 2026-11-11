import { describe, it, expect } from 'vitest';
import { half, twice } from './half';

describe('half', () => {
  it('halves', () => { expect(half(4)).toBe(2); });
  it('is a function', () => { expect(typeof twice).toBe('function'); });
});
