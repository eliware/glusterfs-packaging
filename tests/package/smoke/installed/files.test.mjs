import { test, expect } from "@jest/globals";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import validate from "../../../../src/package/smoke/installed/files.mjs";
const hash = (data) => createHash("sha256").update(data).digest("hex");
const entry = (name, data) => ({ name, data, sha256: hash(data) });
const pkg = entry("pool/main/g/glusterfs/glusterfs-cli_1.deb", Buffer.from("x"));
const index = entry(
  "dists/stable/main/binary-amd64/Packages.gz",
  gzipSync(
    [
      "Package: glusterfs-cli",
      "Version: 1",
      "Architecture: amd64",
      "Filename: " + pkg.name,
      "Size: 1",
      "SHA256: " + pkg.sha256,
    ].join("\n"),
  ),
);
const outputs = [pkg, index].map((file) => ({
  path: file.name,
  sha256: file.sha256,
  size: file.data.length,
}));
const proof = {
  request_id: "123",
  lane: "debian-stable",
  attempt: 1,
  inputs: { format: "deb", package_version: "1" },
  source_commit: "abc",
  outputs,
};
const bundle = { schema: 1, request_id: "123", lane: "debian-stable", attempt: 1, files: outputs };
const environment = {
  CONDUCTOR_SMOKE_STAGE: "smoke-1",
  CONDUCTOR_SMOKE_LANE: bundle.lane,
  CONDUCTOR_SMOKE_REQUEST_ID: "123",
  CONDUCTOR_SMOKE_ATTEMPT: "1",
  CONDUCTOR_SOURCE_REVISION: "abc",
  CONDUCTOR_SMOKE_CANDIDATE_DIGEST: "sha256:" + hash(JSON.stringify(outputs)),
  SMOKE_DISTRIBUTION: "debian-bookworm",
};
const files = [
  pkg,
  index,
  ...Object.entries({
    "bundle.json": bundle,
    "result.json": { build: proof },
    "build-proof.json": proof,
    "build-proof.json.asc": "signature",
    "build.log": "log",
    ".candidate-manifest.json": {},
    ".candidate-ready.json": {},
  }).map(([name, value]) => entry(name, Buffer.from(JSON.stringify(value)))),
];
test("binds the package bytes to the conductor digest and request", () => {
  const input = { environment, files, format: "deb" };
  expect(validate(input)).toBeUndefined();
  expect(() =>
    validate({ ...input, files: [entry(pkg.name, Buffer.from("y")), ...files.slice(1)] }),
  ).toThrow("does not match");
  expect(() =>
    validate({
      ...input,
      environment: { ...environment, CONDUCTOR_SMOKE_CANDIDATE_DIGEST: "wrong" },
    }),
  ).toThrow("identity");
  expect(() =>
    validate({ ...input, files: [...files, entry("unexpected.deb", Buffer.from("x"))] }),
  ).toThrow("unlisted");
});
test("checks the local repository index", () => {
  const local = {
    LOCAL_PACKAGE_BUILD: "1",
    PACKAGE_VERSION: "1",
    SMOKE_DISTRIBUTION: "debian-bookworm",
  };
  expect(validate({ environment: local, files: [pkg, index], format: "deb" })).toBeUndefined();
  const rpm = entry("glusterfs-1.rpm", Buffer.from("x"));
  const input = {
    environment: local,
    files: [rpm, entry("SHA256SUMS", Buffer.from(rpm.sha256 + "  " + rpm.name))],
    format: "rpm",
  };
  expect(validate(input)).toBeUndefined();
  expect(() => validate({ ...input, files: [...input.files, rpm] })).toThrow("checksums");
});
