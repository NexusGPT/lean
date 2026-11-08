// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { titleOr } from './candidate';

describe('titleOr', () => {
  it('falls back with no title', () => { expect(titleOr('x')).toBe('x'); });
});
