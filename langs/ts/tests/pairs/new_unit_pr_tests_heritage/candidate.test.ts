import { describe, expect, it } from 'vitest';
import { NotFoundError } from 'service-errors';
import { requireId, requireSession } from './candidate';

describe('sessions', () => {
  it('an empty session is not found', () => {
    expect(() => requireSession('')).toThrow(NotFoundError);
  });
  it('a session is its id', () => {
    expect(requireSession('s1')).toBe('s1');
  });
  it('an empty id is not found', () => {
    expect(() => requireId('')).toThrow(NotFoundError);
  });
});
