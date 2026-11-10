import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { debounce } from "./candidate";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("calls once after the quiet period", () => {
  const f = vi.fn();
  const d = debounce(f, 100);
  d(1);
  vi.advanceTimersByTime(50);
  d(2);
  vi.advanceTimersByTime(100);
  expect(f).toHaveBeenCalledTimes(1);
  expect(f).toHaveBeenCalledWith(2);
});
