import { expect, jest, test } from "@jest/globals";
import { Readable } from "node:stream";
import createImageBuildProof from "../../../../src/conductor/image/buildkit/proof.mjs";

const input = (overrides = {}) => ({
  requestId: "1234567890124",
  attempt: 2,
  lane: { id: "debian-stable", format: "deb" },
  distribution: "debian",
  fields: {
    version: "12.0",
    base_image: "debian:12-slim",
    base_image_digest: `sha256:${"a".repeat(64)}`,
    package_candidate: "debian-stable-12.0",
    package_provenance: "https://repo/provenance.json",
    deb_repo_url: "https://repo/deb/",
    source_commit: "b".repeat(40),
    packaging_commit: "c".repeat(40),
  },
  builderDigest: `sha256:${"d".repeat(64)}`,
  buildArgs: ["GLUSTER_VERSION=12.0", "DEB_REPO_URL=https://repo/deb/"],
  output: "/workspace/image.oci.tar",
  logFile: "/workspace/image.log",
  manifestDigest: `sha256:${"e".repeat(64)}`,
  read: jest.fn(async () => "token=secret"),
  write: jest.fn(async () => {}),
  openFile: jest.fn(() => Readable.from([Buffer.from("oci-export")])),
  ...overrides,
});

test("creates a canonical image BuildKit proof and sanitizes its log", async () => {
  const values = input();
  const proof = await createImageBuildProof(values);
  expect(proof).toMatchObject({
    schema: 1,
    provider: "buildkit",
    request_id: "1234567890124",
    lane: "debian-stable",
    attempt: 2,
    platform: "linux/amd64",
    builder_digest: `sha256:${"d".repeat(64)}`,
    outputs: [{ path: "image.oci.tar", size: 10, sha256: expect.any(String) }],
    manifest_digest: `sha256:${"e".repeat(64)}`,
  });
  expect(proof.inputs_sha256).toMatch(/^[a-f0-9]{64}$/);
  expect(proof.logs_sha256).not.toBe(`token=secret`);
  expect(values.write).toHaveBeenCalledWith(values.logFile, "token=[REDACTED]");
});

test("rejects invalid image proof identity and digests", async () => {
  await expect(createImageBuildProof(input({ requestId: "uuid" }))).rejects.toThrow(
    "request ID must be decimal",
  );
  await expect(createImageBuildProof(input({ attempt: 0 }))).rejects.toThrow(
    "attempt must be a positive integer",
  );
  await expect(createImageBuildProof(input({ builderDigest: "latest" }))).rejects.toThrow(
    "builder must use a verified SHA256 digest",
  );
  await expect(createImageBuildProof(input({ manifestDigest: "latest" }))).rejects.toThrow(
    "export must have a verified SHA256 manifest digest",
  );
  await expect(createImageBuildProof(input({ requestId: undefined }))).rejects.toThrow(
    "request ID must be decimal",
  );
  await expect(createImageBuildProof(input({ builderDigest: undefined }))).rejects.toThrow(
    "builder must use a verified SHA256 digest",
  );
  await expect(createImageBuildProof(input({ manifestDigest: undefined }))).rejects.toThrow(
    "export must have a verified SHA256 manifest digest",
  );
});
