import { expect, test } from "@jest/globals";
import createPackageBuildProof from "../../../../../src/conductor/run/package/buildkit/proof.mjs";

test("creates a stable direct-build proof with sorted input hashing", () => {
  const lane = {
    id: "debian-stable",
    format: "deb",
    channel: "stable",
    sourceRef: "v12.0",
    sourceCommit: "a".repeat(40),
    version: "12.0",
    packageVersion: "12.0-1",
    distribution: "debian",
    suite: "bookworm",
  };
  const input = {
    job: { job_uid: "job", pod_uid: "pod", run_id: "1234", bundle_sha256: "a".repeat(64) },
    requestId: "123456789012345678",
    attempt: 2,
    lane,
    conductorRevision: "c".repeat(40),
    builderImage: `ghcr.io/eliware/debian-builder@sha256:${"b".repeat(64)}`,
    nodeRuntimeDigest: `sha256:${"e".repeat(64)}`,
    buildArgs: [
      "PACKAGE_FORMAT=deb",
      "NODE_RUNTIME_IMAGE=ghcr.io/eliware/centos10-node26@sha256:" + "e".repeat(64),
    ],
    files: [
      {
        name: "pool/main/g/glusterfs/glusterfs.deb",
        data: Buffer.from("deb"),
        sha256: "d".repeat(64),
      },
    ],
    log: Buffer.from("build output"),
  };
  const proof = createPackageBuildProof(input);
  expect(proof).toMatchObject({
    schema: 1,
    provider: "kubernetes",
    request_id: input.requestId,
    lane: lane.id,
    attempt: 2,
    platform: "linux/amd64",
    source_commit: lane.sourceCommit,
    packaging_commit: input.conductorRevision,
    builder_digest: `sha256:${"b".repeat(64)}`,
    inputs: {
      format: "deb",
      distribution: "debian",
      suite: "bookworm",
      base_digests: {
        package_builder: `sha256:${"b".repeat(64)}`,
        node_runtime: `sha256:${"e".repeat(64)}`,
      },
      build_args: {
        PACKAGE_FORMAT: "deb",
        NODE_RUNTIME_IMAGE: `ghcr.io/eliware/centos10-node26@sha256:${"e".repeat(64)}`,
      },
    },
    outputs: [{ path: "pool/main/g/glusterfs/glusterfs.deb", size: 3, sha256: "d".repeat(64) }],
  });
  expect(proof.inputs_sha256).toMatch(/^[a-f0-9]{64}$/);
  expect(proof.logs_sha256).toMatch(/^[a-f0-9]{64}$/);
});

test("rejects a package builder reference without a digest", () => {
  expect(() =>
    createPackageBuildProof({
      requestId: "1",
      attempt: 1,
      lane: {
        id: "lane",
        format: "rpm",
        channel: "stable",
        sourceRef: "v1",
        sourceCommit: "a",
        version: "1",
        packageVersion: "1",
        distribution: "epel10",
      },
      conductorRevision: "c",
      builderImage: "builder:latest",
      nodeRuntimeDigest: `sha256:${"e".repeat(64)}`,
      buildArgs: ["PACKAGE_FORMAT=rpm"],
      files: [],
      log: Buffer.alloc(0),
    }),
  ).toThrow("no immutable digest");
});

test("rejects malformed build arguments and missing base digests", () => {
  const input = {
    job: { job_uid: "job", pod_uid: "pod", run_id: "1234", bundle_sha256: "a".repeat(64) },
    requestId: "1",
    attempt: 1,
    lane: {
      id: "lane",
      format: "rpm",
      channel: "stable",
      sourceRef: "v1",
      sourceCommit: "a".repeat(40),
      version: "1",
      packageVersion: "1",
      distribution: "epel10",
    },
    conductorRevision: "c".repeat(40),
    builderImage: `ghcr.io/eliware/builder@sha256:${"d".repeat(64)}`,
    nodeRuntimeDigest: `sha256:${"e".repeat(64)}`,
    buildArgs: ["PACKAGE_FORMAT=rpm"],
    files: [],
    log: Buffer.alloc(0),
  };
  expect(createPackageBuildProof(input)).toMatchObject({ inputs: { suite: "" } });
  expect(() => createPackageBuildProof({ ...input, buildArgs: undefined })).toThrow(
    "requires build arguments",
  );
  expect(() => createPackageBuildProof({ ...input, buildArgs: [null] })).toThrow(
    "invalid build argument",
  );
  expect(() => createPackageBuildProof({ ...input, buildArgs: ["bad"] })).toThrow(
    "invalid build argument",
  );
  expect(() =>
    createPackageBuildProof({ ...input, buildArgs: ["PACKAGE_FORMAT=rpm", "PACKAGE_FORMAT=deb"] }),
  ).toThrow("duplicate build arguments");
  expect(() => createPackageBuildProof({ ...input, nodeRuntimeDigest: "latest" })).toThrow(
    "Node runtime has no immutable digest",
  );
  expect(() => createPackageBuildProof({ ...input, nodeRuntimeDigest: undefined })).toThrow(
    "Node runtime has no immutable digest",
  );
  expect(() => createPackageBuildProof({ ...input, lane: null })).toThrow();
});
