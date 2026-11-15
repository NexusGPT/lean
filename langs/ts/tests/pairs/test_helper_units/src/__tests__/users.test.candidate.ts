import { describe, it, expect } from 'vitest';
import { makeUser } from './helpers';

function named(n: string): string {
  return makeUser(n).name;
}

describe('users', () => {
  it('names', () => { expect(named('a')).toBe('a'); });
});
