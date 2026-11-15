import { describe, expect, it, vi } from 'vitest';
import { Greet } from './candidate';

describe('Greet', () => {
  it('greets the parsed name', async () => {
    const command = new Greet();
    vi.spyOn(command as any, 'parse').mockResolvedValue({ args: { name: 'ada' } });
    expect(await command.run()).toBe('hello ada');
  });
});
