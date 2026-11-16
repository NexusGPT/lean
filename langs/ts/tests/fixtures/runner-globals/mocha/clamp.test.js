// mocha's BDD aliases: context and specify, as the mocha command line gives them
import assert from 'node:assert';
import { clamp } from './src.js';
describe('clamp', () => {
  context('inside', () => { specify('keeps the value', () => { assert.strictEqual(clamp(5, 0, 10), 5); }); });
  context('above', () => { specify('cuts to the top', () => { assert.strictEqual(clamp(15, 0, 10), 10); }); });
});
