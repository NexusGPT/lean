import { describe, it, expect } from 'vitest';
import { rateFor } from './candidate';

describe('rateFor', () => {
  it('takes the tier whose minimum the amount reaches', () => {
    expect(rateFor({ tiers: [{ min: 0, rate: 1 }, { min: 100, rate: 2 }] } as never, 100)).toBe(2);
  });
  it('is -1 without tiers', () => {
    expect(rateFor({} as never, 5)).toBe(-1);
  });
});
