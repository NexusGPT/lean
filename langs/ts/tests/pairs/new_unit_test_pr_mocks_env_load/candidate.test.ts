import { expect, it, vi } from "vitest";
import { allowed } from "./candidate";

vi.hoisted(() => { process.env.RATE_LIMIT = "3"; });

it("allows up to the limit", () => {
  expect(allowed(3)).toBe(true);
  expect(allowed(4)).toBe(false);
});
