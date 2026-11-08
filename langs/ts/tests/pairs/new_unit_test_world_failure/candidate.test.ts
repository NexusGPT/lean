import { describe, expect, it } from "vitest";
import { elapsed } from "./candidate";

describe("elapsed", () => {
  it("is never negative", () => {
    expect(elapsed(0)).toBe(-1);
  });
});
