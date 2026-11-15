import { describe, expect, it } from 'vitest';
import { BadRequestError, NotFoundError } from 'service-errors';
import { loadName, requireId, requireName } from './candidate';

describe('names', () => {
  it('an empty name is not found', () => {
    expect(() => requireName('')).toThrow(NotFoundError);
  });
  it('a flag is a bad request', () => {
    expect(() => requireName('-x')).toThrow(BadRequestError);
  });
  it('a loaded empty name is not found', async () => {
    await expect(loadName('')).rejects.toThrow(NotFoundError);
  });
  it('the error is an instance', () => {
    let caught: unknown;
    try { requireName(''); } catch (e) { caught = e; }
    expect(caught).toBeInstanceOf(NotFoundError);
  });
});

describe('ids', () => {
  it('an empty id is not found', () => {
    expect(() => requireId('')).toThrow(NotFoundError);
  });
});
