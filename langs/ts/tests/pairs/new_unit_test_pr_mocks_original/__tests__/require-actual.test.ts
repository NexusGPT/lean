import { expect, it, jest } from '@jest/globals';
import { gross } from '../price';

jest.mock('../tax', () => ({ ...jest.requireActual<typeof import('../tax')>('../tax'), taxRate: () => 0.2 }));

it('adds a fifth', () => {
  expect(gross(10)).toBe('EUR 12');
});
