// @vitest-environment jsdom
import { expect, test } from 'vitest';
import { label } from '../candidate';

test('label of an element', () => {
  expect(label(null)).toBe('none');
});
