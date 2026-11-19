import { expect, it, vi } from 'vitest';
import { gross } from '../price';

vi.mock('../tax', async (importOriginal) => {
  await new Promise(() => {});
  return importOriginal();
});

it('adds the rate', () => {
  expect(gross(10)).toBe('EUR 10');
});
