import { expect, test } from 'vitest';
import { label } from '../candidate';

test('label of nothing', () => {
  expect(label(null)).toBe('none');
});
