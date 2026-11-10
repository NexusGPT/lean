import { describe, it } from 'vitest';
import { makeUser } from './helpers/make-user';

const NAME = 'ada';

describe('makeUser', () => {
  it('keeps the name', () => {
    if (makeUser(NAME).name !== NAME) throw new Error('name');
  });
});
