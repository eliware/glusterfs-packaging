import { expect, jest, test } from "@jest/globals";
import assertConfiguredPackageIdentity from "../../../../src/package-build/rpms/package/identity.mjs";

const verify = (packageVersionOverride, makefile) =>
  assertConfiguredPackageIdentity({
    packageVersionOverride,
    readFile: jest.fn(async () => makefile),
    sourceDir: "/source",
  });

test("accepts a configured release and a git release identity", async () => {
  await expect(
    verify("1.2", "PACKAGE_VERSION = 1.2\nPACKAGE_RELEASE = 0\n"),
  ).resolves.toBeUndefined();
  await expect(
    verify("1.2-0.gitabcdef", "PACKAGE_VERSION = 1.2\nPACKAGE_RELEASE = 0.gitabcdef\n"),
  ).resolves.toBeUndefined();
});

test("skips identity reads when no override exists", async () => {
  const readFile = jest.fn();
  await expect(
    assertConfiguredPackageIdentity({ packageVersionOverride: "", readFile, sourceDir: "/source" }),
  ).resolves.toBeUndefined();
  expect(readFile).not.toHaveBeenCalled();
});

test("rejects an identity that differs from the requested version", async () => {
  await expect(verify("1.3", "PACKAGE_VERSION = 1.2\nPACKAGE_RELEASE = 0\n")).rejects.toThrow(
    "configured RPM identity 1.2-0 does not match expected 1.3-0",
  );
});
