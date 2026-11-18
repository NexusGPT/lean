import { expect, it, vi } from 'vitest';
import { gross } from '../price';

vi.mock('../tax', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../tax')>();
  return { ...actual, taxRate: vi.fn(() => 0.5) };
});

it('adds half on top', () => {
  expect(gross(10)).toBe('EUR 15');
});
