import { describe, it, expect } from 'vitest';
import { slugOf, wordsOf } from '../candidate';
import { titles } from './support/cases';

describe('slugOf', () => {
  it('joins the words with a dash', () => {
    for (const c of titles) expect(slugOf(c.title)).toBe(c.slug);
  });
});

describe('wordsOf', () => {
  it('counts the words', () => {
    for (const c of titles) expect(wordsOf(c.title)).toBe(c.words);
  });
});
