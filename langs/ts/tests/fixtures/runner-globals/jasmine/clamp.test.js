// jasmine's globals: spyOn and fail, as the jasmine command line gives them
import { clamp } from './src.js';
describe('clamp', () => {
  it('keeps a value inside', () => { expect(clamp(5, 0, 10)).toBe(5); });
  it('calls through a spy', () => { const o = { f: (x) => clamp(x, 0, 10) }; spyOn(o, 'f'); o.f(15); expect(o.f).toHaveBeenCalled(); if (clamp(15, 0, 10) !== 10) fail('not cut'); });
});
