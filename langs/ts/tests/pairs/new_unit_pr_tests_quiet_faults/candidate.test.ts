import { beforeEach, describe, expect, it } from 'vitest';
import { Registry } from 'service-registry';
import { total } from './candidate';

describe('total', () => {
  beforeEach(() => {
    for (let i = 0; i < 40; i++) Registry.register(`k${i}`);
  });
  it('sums', () => {
    expect(total([1, 2, 3])).toBe(6);
  });
});
