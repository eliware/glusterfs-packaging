import { expect, jest, test } from "@jest/globals";
import createPublicationContext from "../../../src/publish/candidate/context.mjs";
import path from "node:path";

test("rejects a missing root before checking Git", async () => {
  const run = jest.fn();
  await expect(
    createPublicationContext({ publishRoot: "/missing", exists: async () => false, run }),
  ).rejects.toThrow("publication root does not exist: /missing");
  expect(run).not.toHaveBeenCalled();
});

test("rejects a root outside Git", async () => {
  const run = jest.fn(async () => ({ stdout: "false\n" }));
  await expect(
    createPublicationContext({ publishRoot: "/repo", exists: async () => true, run }),
  ).rejects.toThrow("publication root is not a Git worktree: /repo (false)");
  expect(run).toHaveBeenCalledWith("git", ["-C", "/repo", "rev-parse", "--is-inside-work-tree"], {
    capture: true,
  });
});

test("creates generation and release paths within the root", async () => {
  const context = await createPublicationContext({
    publishRoot: "/repo",
    exists: async () => true,
    run: async () => ({ stdout: "true\n" }),
  });
  expect(context.generation).toMatch(/^\d{8}T\d{9}Z-\d+-[a-f\d]{8}$/);
  expect(context.generationRoot).toBe(path.join("/repo", ".generations", context.generation));
  expect(context.releaseTarget("metadata/file")).toBe(path.join("/repo", "metadata/file"));
});
