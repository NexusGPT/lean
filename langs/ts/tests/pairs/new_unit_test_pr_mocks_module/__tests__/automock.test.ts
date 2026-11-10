import { expect, it, vi } from "vitest";
import { fetchRate } from "../rates";
import { convert } from "../candidate";

vi.mock("../rates");

it("converts at an automocked rate", async () => {
  vi.mocked(fetchRate).mockResolvedValue(2);
  expect(await convert(10, "EUR")).toBe(20);
});
