import { expect, test } from "@jest/globals";
import findShellPatchEligibility from "../../../src/package-build/patches/shell-eligibility.mjs";

test("accepts eligible mixed shell headers and rejects ineligible patch inputs", async () => {
  const sourceDir = "/source";
  const patchSeries = "/source/debian/patches/series";
  const eligible = await findShellPatchEligibility({
    sourceDir,
    patchSeries,
    has: async () => true,
    read: async (file) =>
      file === patchSeries ? "08-bash-term-in-posix-shell.diff\n" : "#!/bin/bash\n",
  });
  expect(eligible.files).toHaveLength(2);
  await expect(
    findShellPatchEligibility({
      sourceDir,
      patchSeries,
      has: async () => false,
      read: async () => "",
    }),
  ).resolves.toBeNull();
  await expect(
    findShellPatchEligibility({
      sourceDir,
      patchSeries,
      has: async () => true,
      read: async (file) => (file === patchSeries ? "other.diff" : "#!/bin/sh"),
    }),
  ).resolves.toBeNull();
});
