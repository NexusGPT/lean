import { describe, it, expect, vi } from 'vitest';
import { total } from './candidate';

vi.mock('./rates', () => ({ rateOf: () => 2 }));

describe('total', () => {
  it('prices an item at the bulk line at the bulk rate', () => {
    expect(total({ bulk: 3, items: [{ code: 'A', qty: 3 }, { code: 'B', qty: 1 }] } as never)).toBe(10);
  });
});
