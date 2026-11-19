import { expect, it, vi } from 'vitest';
import { readPort } from '../port';

vi.mock('node:fs', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:fs')>()),
  readFileSync: vi.fn(() => '{"port": -1}'),
}));

it('falls back on a negative port', () => {
  expect(readPort('/srv/app')).toBe(8080);
});
