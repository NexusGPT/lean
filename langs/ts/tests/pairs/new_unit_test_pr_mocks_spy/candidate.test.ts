import { expect, it, vi } from "vitest";
import { store, title } from "./candidate";

it("titles a stored name", async () => {
  vi.spyOn(store, "load").mockResolvedValue("Draft");
  await expect(title("a")).resolves.toBe("DRAFT");
});

it("titles nothing as untitled", async () => {
  vi.spyOn(store, "load").mockResolvedValue(null);
  expect(await title("b")).toBe("untitled");
});
