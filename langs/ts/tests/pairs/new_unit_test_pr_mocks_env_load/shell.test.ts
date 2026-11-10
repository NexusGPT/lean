import { expect, it } from "vitest";
import { allowed } from "./candidate";

it("allows under the shell's limit", () => {
  expect(allowed(1)).toBe(true);
});
