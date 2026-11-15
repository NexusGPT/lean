import { describe, expect, it } from 'vitest';
import { Sessions } from './candidate';

describe('Sessions', () => {
  it('rejects cancellation of a session the user cannot access, then streams an owned one', async () => {
    const sessions = new Sessions();
    await expect(sessions.cancel('other')).rejects.toThrow('Session not found');
    expect(await sessions.stream('s1')).toEqual(['open s1', 'close s1']);
  });
});
