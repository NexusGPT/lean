import { expect, it, vi } from 'vitest';
import { gross } from '../price';

vi.mock('../tax', async () => {
  const actual = await vi.importActual<typeof import('../tax')>('../tax');
  return { ...actual, taxRate: () => 0.1 };
});

it('adds a tenth', () => {
  expect(gross(10)).toBe('EUR 11');
});
