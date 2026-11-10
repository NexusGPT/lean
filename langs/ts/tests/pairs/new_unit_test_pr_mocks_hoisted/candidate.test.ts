import { expect, it, vi } from "vitest";
import { notify } from "./candidate";

const { sent } = vi.hoisted(() => ({ sent: vi.fn() }));
vi.mock("./mailer", () => ({ send: sent }));

it("mails the addresses only", () => {
  expect(notify(["a@x.example", "b"])).toBe(1);
  expect(sent).toHaveBeenCalledTimes(1);
  expect(sent).toHaveBeenCalledWith("a@x.example", "hi");
});
