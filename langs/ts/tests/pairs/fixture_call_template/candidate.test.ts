import { describe, expect, it, vi } from 'vitest';
import { quote } from './candidate';

vi.mock('./registry', async () => ({ known: () => true }));

describe('quote', () => {
  it('prices an order of a known account', () => {
    expect(quote('quote', { accountId: 'acct-7f3k', items: 10 })).toBe(100);
  });
  it('refuses another command', () => {
    expect(quote('refund', { accountId: 'acct-7f3k', items: 1 })).toBe(-1);
  });
});
