import { describe, expect, it, vi } from 'vitest';
import { Kit } from 'loader-kit';
import { boot } from './candidate';

describe('boot', () => {
  it('reports what the kit loaded', async () => {
    const kit = new Kit();
    vi.spyOn(kit, 'load').mockResolvedValue('modules');
    expect(await boot(kit)).toBe('got modules');
  });
});
