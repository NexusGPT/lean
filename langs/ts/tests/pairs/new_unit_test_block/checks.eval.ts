import { describe, it, expect } from 'vitest';
import { sum } from './sum';

describe('sum', () => {
  it('adds two numbers', () => {
    expect(sum(1, 2)).toBe(3);
  });
  it('adds a negative', { timeout: 1000 }, () => {
    expect(sum(1, -2)).toBe(1);
  });
  it.skip('adds later', () => {
    expect(sum(2, 2)).toBe(4);
  });
});

describe('sum again', () => {
  it('adds zero', () => {
    expect(sum(0, 0)).toBe(1);
  });
});

it('adds itself', () => {
  expect(sum(2, 2)).toBe(5);
});
