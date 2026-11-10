import { expect, it, vi } from "vitest";
import { convert } from "../candidate";

vi.mock("../rates", () => ({ fetchRate: vi.fn(async () => 2) }));

it("converts at the service's rate", async () => {
  expect(await convert(10, "EUR")).toBe(20);
});
