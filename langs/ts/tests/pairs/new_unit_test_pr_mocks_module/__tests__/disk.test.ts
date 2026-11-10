import { expect, it, vi } from "vitest";
import { readPort } from "../disk";

vi.mock("node:fs", () => ({ readFileSync: vi.fn(() => '{"port": -1}') }));

it("falls back on a negative port", () => {
  expect(readPort("server.json")).toBe(8080);
});
