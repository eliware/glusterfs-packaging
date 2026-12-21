import { expect, jest, test } from "@jest/globals";
import createPackageRecord from "../../../../src/conductor/write/package/record.mjs";

test("includes the packaging commit in the record", async () => {
  const run = jest.fn(async () => ({ stdout: "abc\n" }));
  const record = await createPackageRecord({
    lane: { id: "debian", channel: "stable" },
    result: {},
    run,
    repoRoot: "/repo",
    packageRepository: "/stable/",
    validation: {},
    smoke2: {},
  });
  expect(record.packaging_commit).toBe("abc");
  expect(run).toHaveBeenCalledWith("git", ["rev-parse", "HEAD"], { capture: true, cwd: "/repo" });
});
