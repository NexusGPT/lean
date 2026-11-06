// a test file importing another test file: the imported one is a test file the runner collects on its own, refused as before
import { describe, it, expect } from 'vitest';
import { wordsOf } from '../candidate';
import './candidate.test';

describe('wordsOf again', () => {
  it('counts one word', () => { expect(wordsOf('one')).toBe(1); });
});
