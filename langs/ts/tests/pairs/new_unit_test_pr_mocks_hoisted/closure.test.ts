import { expect, it, vi } from "vitest";
import { notify } from "./candidate";

const log: string[] = [];
vi.mock("./mailer", () => ({ send: (to: string) => { log.push(to); } }));

it("mails through a closure over the file", () => {
  expect(notify(["a@x.example"])).toBe(1);
  expect(log).toEqual(["a@x.example"]);
});
