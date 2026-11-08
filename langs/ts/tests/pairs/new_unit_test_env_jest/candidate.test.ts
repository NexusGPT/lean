/**
 * @jest-environment jsdom
 */
import { titleOr } from './candidate';

describe('titleOr', () => {
  it('falls back with no title', () => { expect(titleOr('x')).toBe('x'); });
});
