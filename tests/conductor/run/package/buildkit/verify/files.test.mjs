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

test("requires DEB package and repository index", () => {
  const lane = { id: "debian-stable", format: "deb" };
  expect(() =>
    verifyPackageFiles(lane, [
      { name: "pool/glusterfs.deb" },
      { name: "dists/stable/Packages.gz" },
    ]),
  ).not.toThrow();
  expect(() => verifyPackageFiles(lane, [{ name: "dists/stable/Packages.gz" }])).toThrow(
    "has no .deb package",
  );
  expect(() => verifyPackageFiles(lane, [{ name: "pool/glusterfs.deb" }])).toThrow(
    "has no DEB repository index",
  );
});
