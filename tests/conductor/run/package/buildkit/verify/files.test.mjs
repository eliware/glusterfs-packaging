import { expect, test } from "@jest/globals";
import verifyPackageFiles from "../../../../../../src/conductor/run/package/buildkit/verify/files.mjs";

test("requires RPM package and repository metadata", () => {
  const lane = { id: "epel10-stable", format: "rpm" };
  expect(() =>
    verifyPackageFiles(lane, [{ name: "glusterfs.rpm" }, { name: "repodata/repomd.xml" }]),
  ).not.toThrow();
  expect(() => verifyPackageFiles(lane, [{ name: "repodata/repomd.xml" }])).toThrow(
    "has no .rpm package",
  );
  expect(() => verifyPackageFiles(lane, [{ name: "glusterfs.rpm" }])).toThrow(
    "has no RPM repository metadata",
  );
});
