import { describe, expect, it } from "vitest";
import { mock } from "vitest-mock-extended";
import { Renamer, type Repo } from "./candidate";

describe("Renamer", () => {
  it("saves the trimmed name", async () => {
    const repo = mock<Repo>();
    repo.find.calledWith("a").mockResolvedValue({ id: "a", name: "x" });
    expect(await new Renamer(repo).rename("a", " y ")).toBe(true);
    expect(repo.save).toHaveBeenCalledWith({ id: "a", name: "y" });
  });

  it("refuses an unknown id", async () => {
    const repo = mock<Repo>();
    expect(await new Renamer(repo).rename("b", "y")).toBe(false);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
