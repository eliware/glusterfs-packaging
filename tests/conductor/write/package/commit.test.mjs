import { expect, jest, test } from "@jest/globals";
import readPackagingCommit from "../../../../src/conductor/write/package/commit.mjs";

test("reads the current packaging commit", async () => {
  const run = jest.fn(async () => ({ stdout: "abc\n" }));
  await expect(readPackagingCommit({ repoRoot: "/repo", run })).resolves.toBe("abc");
  expect(run).toHaveBeenCalledWith("git", ["rev-parse", "HEAD"], {
    capture: true,
    cwd: "/repo",
  });
});
