import { afterEach, expect, it, vi } from "vitest";
import { pageSize } from "./candidate";

afterEach(() => { vi.unstubAllEnvs(); });

it("reads a set size", () => {
  vi.stubEnv("PAGE_SIZE", "50");
  expect(pageSize()).toBe(50);
});

it("falls back on a zero size", () => {
  vi.stubEnv("PAGE_SIZE", "0");
  expect(pageSize()).toBe(20);
});

it("falls back on the shell's size", () => {
  expect(pageSize()).toBe(20);
});
