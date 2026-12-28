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

test("uses a complete image revision without Git", async () => {
  const saved = process.env.CONDUCTOR_SOURCE_REVISION;
  try {
    process.env.CONDUCTOR_SOURCE_REVISION = "a".repeat(40);
    await expect(readPackagingCommit({})).resolves.toBe("a".repeat(40));
    process.env.CONDUCTOR_SOURCE_REVISION = "bad";
    await expect(readPackagingCommit({})).rejects.toThrow("CONDUCTOR_SOURCE_REVISION");
  } finally {
    if (saved === undefined) delete process.env.CONDUCTOR_SOURCE_REVISION;
    else process.env.CONDUCTOR_SOURCE_REVISION = saved;
  }
});
