import { describe, expect, it } from 'vitest';
import { NotFoundError } from 'service-errors';
import { Names } from './candidate';

describe('Names', () => {
  it('an empty name is not found', () => {
    expect(() => new Names().require('')).toThrow(NotFoundError);
  });
  it('a name is prefixed', () => {
    expect(new Names().require('a')).toBe('n:a');
  });
  it('an empty id is not found', () => {
    expect(() => new Names().requireId('')).toThrow(NotFoundError);
  });
});
