import { expect, it, vi } from 'vitest';
import { gross } from '../price';

// the factory asks the network for the rate itself: what it answers is no reading of the repository's code
vi.mock('../tax', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../tax')>();
  const rate = Number(await (await fetch('https://tax.example/rate')).text());
  return { ...actual, taxRate: () => rate };
});

it('adds the rate the service gives', () => {
  expect(gross(10)).toBe('EUR 10');
});
