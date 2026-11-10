import { expect, it, vi } from "vitest";
import * as m from "./candidate";

it("titles through a spied export", async () => {
  vi.spyOn(m, "shout").mockReturnValue("X");
  expect(await m.title("c")).toBe("untitled");
});
