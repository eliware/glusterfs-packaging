import { expect, jest, test } from "@jest/globals";
import cloneSource from "../../../src/package-build/source/clone.mjs";

const setup = (sourceCommit) => ({
  repository: "https://example.test/source.git",
  sourceDir: "/source",
  sourceRef: "v1",
  sourceCommit,
  executeInteractive: jest.fn(),
});

test("clones the requested branch with shallow history", async () => {
  const input = setup("");
  await cloneSource(input);
  expect(input.executeInteractive.mock.calls).toEqual([
    ["git", ["clone", "--branch", "v1", "--depth", "1", input.repository, "/source"]],
  ]);
});

test("fetches and checks out the resolved commit", async () => {
  const input = setup("abc");
  await cloneSource(input);
  expect(input.executeInteractive.mock.calls).toEqual([
    [
      "git",
      ["clone", "--filter=blob:none", "--no-tags", "--no-checkout", input.repository, "/source"],
    ],
    ["git", ["-C", "/source", "fetch", "--depth", "1", "origin", "abc"]],
    ["git", ["-C", "/source", "checkout", "--detach", "FETCH_HEAD"]],
  ]);
});

test("stops before checkout if the fetch fails", async () => {
  const input = setup("abc");
  input.executeInteractive
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error("fetch failed"));
  await expect(cloneSource(input)).rejects.toThrow("fetch failed");
  expect(input.executeInteractive).toHaveBeenCalledTimes(2);
});
