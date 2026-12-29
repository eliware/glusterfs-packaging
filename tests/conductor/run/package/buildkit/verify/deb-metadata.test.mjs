import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { expect, test } from "@jest/globals";
import verifyDebMetadata from "../../../../../../src/conductor/run/package/buildkit/verify/deb-metadata.mjs";

const digest = (data) => createHash("sha256").update(data).digest("hex");
const lane = {
  id: "debian-stable",
  format: "deb",
  packageVersion: "12.0-1",
  distribution: "debian",
  suite: "bookworm",
};
const packageFile = { name: "pool/glusterfs.deb", data: Buffer.from("deb") };
const debIndex = (overrides = {}) => {
  const record = {
    Package: "glusterfs",
    Version: lane.packageVersion,
    Architecture: "amd64",
    Filename: packageFile.name,
    Size: String(packageFile.data.length),
    SHA256: digest(packageFile.data),
    Description: "GlusterFS package",
    ...overrides,
  };
  return gzipSync(
    Buffer.from(
      `${Object.entries(record)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => `${key}: ${value}`)
        .join("\n")}\n continuation text\n`,
    ),
  );
};
const indexFile = (overrides) => ({
  name: "dists/stable/main/binary-amd64/Packages.gz",
  data: debIndex(overrides),
});
const check = (testLane, files) => verifyDebMetadata({ lane: testLane, files });

test.each([
  ["debian", "bookworm"],
  ["ubuntu", "noble"],
])("checks stable and rolling libraries for %s", (distribution, suite) => {
  for (const packageVersion of ["11.2-5eliware1", "2026.12.29~rolling.g8bed9a24f5ee-1"]) {
    for (const Package of ["libglusterfs0", "libglusterfs-dev", "libgfapi0-dbgsym"]) {
      expect(() =>
        check({ ...lane, distribution, suite, packageVersion }, [
          packageFile,
          indexFile({ Package, Version: packageVersion }),
        ]),
      ).not.toThrow();
    }
  }
});
test("verifies DEB indexes against exact package bytes", () => {
  expect(() => check(lane, [packageFile, indexFile()])).not.toThrow();
});

test("rejects suite, missing index, and an incomplete package set", () => {
  expect(() => check({ ...lane, suite: "noble" }, [packageFile, indexFile()])).toThrow(
    "operating system and suite",
  );
  expect(() => check(lane, [packageFile])).toThrow("no amd64 repository index");
  expect(() =>
    check(lane, [{ name: "dists/stable/main/binary-amd64/Packages.gz", data: gzipSync("") }]),
  ).toThrow("exact package set");
});

test("rejects malformed Debian index lines", () => {
  const malformed = gzipSync(Buffer.from("Package: glusterfs\n\n continuation without a field\n"));
  expect(() =>
    check(lane, [
      packageFile,
      { name: "dists/stable/main/binary-amd64/Packages.gz", data: malformed },
    ]),
  ).toThrow("malformed continuation data");
});

test("rejects duplicate Debian metadata fields", () => {
  const duplicate = gzipSync(
    Buffer.from("Package: glusterfs\nPackage: glusterfs\nVersion: 12.0-1\n"),
  );
  expect(() =>
    check(lane, [
      packageFile,
      { name: "dists/stable/main/binary-amd64/Packages.gz", data: duplicate },
    ]),
  ).toThrow("malformed package metadata");
});

test.each([
  [{ Package: "other" }, "identity does not match"],
  [{ Package: undefined }, "identity does not match"],
  [{ Version: "11.2-1" }, "version or architecture"],
  [{ Architecture: "arm64" }, "version or architecture"],
  [{ Filename: "pool/missing.deb" }, "unsafe package path"],
  [{ Filename: "../pool/glusterfs.deb" }, "unsafe package path"],
  [{ Filename: "/pool/glusterfs.deb" }, "unsafe package path"],
  [{ Filename: undefined }, "unsafe package path"],
  [{ SHA256: "0".repeat(64) }, "does not match package bytes"],
  [{ Size: "999" }, "does not match package bytes"],
])("rejects DEB metadata mismatch", (overrides, message) => {
  expect(() => check(lane, [packageFile, indexFile(overrides)])).toThrow(message);
});

test("rejects duplicate package paths in an index", () => {
  const duplicated = gzipSync(
    Buffer.concat([gunzipSync(debIndex()), Buffer.from("\n"), gunzipSync(debIndex())]),
  );
  expect(() =>
    check(lane, [
      packageFile,
      { name: "dists/stable/main/binary-amd64/Packages.gz", data: duplicated },
    ]),
  ).toThrow("unsafe package path");
});

test("rejects package sets not represented by the repository index", () => {
  expect(() =>
    check(lane, [packageFile, { name: "pool/other.deb", data: Buffer.from("other") }, indexFile()]),
  ).toThrow("exact package set");
});
