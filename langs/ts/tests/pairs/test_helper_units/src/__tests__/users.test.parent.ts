import { describe, it, expect } from 'vitest';
import { makeUser } from './helpers';

describe('users', () => {
  it('names', () => { expect(makeUser('a').name).toBe('a'); });
});
