import { test, expect, jest } from "@jest/globals";
import path from "node:path";
import runSelectLaneImageJobs from "../../src/conductor/select-lane-image-jobs.mjs";
import createImageResult from "../../test-fixtures/image-result.mjs";

const runId = "1234567890123";
const selectLaneImageJobs = (input) =>
  runSelectLaneImageJobs({ ...input, packagingCommit: input.packagingCommit ?? "c".repeat(40) });
const lane = { id: "lane1", version: "1", format: "deb", sourceCommit: "a".repeat(40) };
const targets = [
  ["debian", "debian", "gluster-debian"],
  ["oracle", "oracle", "gluster-oracle"],
];

test("rebuilds when image provenance verification fails", async () => {
  const imageInputsMatch = jest.fn(() => false);
  const saved = createImageResult({
    lane,
    distribution: "debian",
    repositoryName: "gluster-debian",
    provider: "actions",
  });
  const result = await selectLaneImageJobs({
    lane,
    runId,
    targets: [targets[0]],
    checkpoint: { images: { debian: { provenance: "/proof", result: saved } } },
    imageInputsMatch,
    env: () => "/publish",
    exists: async () => true,
    run: async () => {
      throw new Error("invalid signature");
    },
    readFile: async () => "{}",
    repoRoot: "/repo",
    log: jest.fn(),
  });
  expect(result.imageJobs).toHaveLength(1);
  expect(imageInputsMatch).toHaveBeenCalledWith(
    expect.objectContaining({ provenanceExists: false }),
  );
});

test("rebuilds a checkpoint that has no complete smoke identity", async () => {
  const imageInputsMatch = jest.fn(() => true);
  const saved = createImageResult({
    lane,
    distribution: "debian",
    repositoryName: "gluster-debian",
  });
  delete saved.run_id;
  const result = await selectLaneImageJobs({
    lane,
    runId,
    targets,
    checkpoint: { images: { debian: { provenance: "/proof", result: saved } } },
    imageInputsMatch,
    run: jest.fn(),
    repoRoot: "/repo",
    env: (_name, fallback) => fallback,
    exists: async () => true,
    log: jest.fn(),
  });
  expect(result.images).toEqual([saved]);
  expect(result.imageJobs).toHaveLength(1);
  expect(imageInputsMatch).toHaveBeenCalledTimes(1);
});

test("rejects provenance with an unsupported BuildKit proof provider", async () => {
  const saved = createImageResult({
    lane,
    distribution: "debian",
    repositoryName: "gluster-debian",
    provider: "actions",
  });
  const imageInputsMatch = jest.fn(() => false);
  const result = await selectLaneImageJobs({
    lane,
    runId,
    targets: [["debian", "debian", "gluster-debian"]],
    checkpoint: { images: { debian: { provenance: "/proof", result: saved } } },
    imageInputsMatch,
    run: jest.fn(async () => {}),
    repoRoot: "/repo",
    readFile: async () =>
      JSON.stringify({
        record: {
          kind: "image",
          image: saved.image,
          digest: saved.digest,
          source: { commit: lane.sourceCommit },
          distribution: "debian",
          build: { provider: "actions", manifest_digest: "wrong" },
        },
      }),
    env: () => "/publish",
    exists: async () => true,
    log: jest.fn(),
  });
  expect(result.imageJobs).toHaveLength(1);
  expect(imageInputsMatch).toHaveBeenCalledWith(
    expect.objectContaining({ provenanceExists: false }),
  );
});

test("verifies direct image proof signatures before reusing a checkpoint", async () => {
  const run = jest.fn(async () => {});
  const saved = createImageResult({
    lane,
    distribution: "debian",
    repositoryName: "gluster-debian",
  });
  saved.provenance = "/proof";
  const result = await selectLaneImageJobs({
    lane,
    runId,
    targets: [["debian", "debian", "gluster-debian"]],
    checkpoint: { images: { debian: { provenance: "/proof", result: saved } } },
    imageInputsMatch: ({ provenanceExists }) => provenanceExists,
    run,
    repoRoot: "/repo",
    readFile: async () =>
      JSON.stringify({
        record: {
          kind: "image",
          image: saved.image,
          digest: saved.digest,
          source: { commit: lane.sourceCommit },
          distribution: "debian",
          build: saved.build,
        },
      }),
    env: () => "/publish",
    exists: async () => true,
    log: jest.fn(),
  });
  expect(result.images).toHaveLength(1);
  expect(run).toHaveBeenCalledWith(
    "gpg",
    [
      "--batch",
      "--verify",
      "/publish/assets/build-proof.json.asc",
      "/publish/assets/build-proof.json",
    ],
    { sensitive: true },
  );
});

test("rebuilds an image when its direct proof digest does not match", async () => {
  const execute = jest.fn(async () => ({}));
  const result = await selectLaneImageJobs({
    lane,
    runId,
    targets: [["debian", "debian", "gluster-debian"]],
    checkpoint: {
      images: {
        debian: {
          provenance: "/proof",
          result: { image: "ghcr.io/eliware/gluster-debian:1", digest: `sha256:${"a".repeat(64)}` },
        },
      },
    },
    imageInputsMatch: ({ provenanceExists }) => provenanceExists,
    run: execute,
    repoRoot: "/repo",
    readFile: async () =>
      JSON.stringify({
        record: {
          kind: "image",
          image: "ghcr.io/eliware/gluster-debian:1",
          digest: `sha256:${"a".repeat(64)}`,
          source: { commit: "abc" },
          distribution: "debian",
          build: { provider: "buildkit", manifest_digest: `sha256:${"b".repeat(64)}` },
        },
      }),
    env: () => "/publish",
    exists: async () => true,
    log: jest.fn(),
  });
  expect(result.imageJobs).toHaveLength(1);
  expect(execute.mock.calls.some(([command]) => command === "gpg")).toBe(false);
});

test("handles missing provenance and package candidate defaults", async () => {
  const imageInputsMatch = jest.fn(() => false);
  const result = await selectLaneImageJobs({
    lane,
    targets: [["debian", "debian", "repo"]],
    checkpoint: { package_candidate: "pending", images: { debian: {} } },
    imageInputsMatch,
    env: (_name, fallback) => fallback,
    exists: async () => false,
    log: jest.fn(),
  });
  expect(result.imageJobs).toHaveLength(1);
  expect(imageInputsMatch).toHaveBeenCalledWith(
    expect.objectContaining({ packageCandidate: "pending", provenanceExists: false }),
  );
});

test("uses result provenance and the lane candidate when checkpoint fields are absent", async () => {
  const image = { image: "checkpoint:image", provenance: "/result-proof" };
  const imageInputsMatch = jest.fn(({ provenanceExists }) => provenanceExists);
  const exists = jest.fn(async () => false);
  const result = await selectLaneImageJobs({
    lane,
    targets: [["debian", "debian", "repository"]],
    checkpoint: {
      images: { debian: { result: image } },
    },
    imageInputsMatch,
    env: (_name, fallback) => fallback,
    exists,
    log: jest.fn(),
  });
  expect(exists).toHaveBeenCalledWith(
    path.join("/var/eliware/glusterfs-repository", "result-proof"),
  );
  expect(imageInputsMatch).toHaveBeenCalledWith(
    expect.objectContaining({ packageCandidate: "lane1-1", provenanceExists: false }),
  );
  expect(result.images).toEqual([]);
});
test("reconciles an uncertain direct publication after identity and proof checks", async () => {
  const expectedImage = "ghcr.io/eliware/gluster-debian:1";
  const recoveredResult = createImageResult({
    lane,
    distribution: "debian",
    repositoryName: "gluster-debian",
  });
  recoveredResult.build_proof_dir = "/work/proof";
  const run = jest.fn(async (_command, args) =>
    args.includes("--config")
      ? { stdout: JSON.stringify({ os: "linux", architecture: "amd64", config: { Labels: {} } }) }
      : { stdout: `${recoveredResult.digest} linux/amd64` },
  );
  const result = await selectLaneImageJobs({
    lane,
    runId,
    targets: [["debian", "debian", "gluster-debian"]],
    checkpoint: {
      images: {
        debian: {
          pending_publication: {
            destination: expectedImage,
            digest: recoveredResult.digest,
            result: recoveredResult,
          },
        },
      },
    },
    imageInputsMatch: jest.fn(),
    env: (_name, fallback) => fallback,
    run,
    readFile: async () => JSON.stringify(recoveredResult.build),
    log: jest.fn(),
  });
  expect(result.imageJobs[0].recoveryIdentity).toEqual({
    run_id: runId,
    request_id: recoveredResult.request_id,
    attempt: recoveredResult.attempt,
    build_request_id: recoveredResult.build.request_id,
    build_attempt: recoveredResult.build.attempt,
  });
  expect(run).toHaveBeenCalledWith(
    "gpg",
    ["--batch", "--verify", "/work/proof/build-proof.json.asc", "/work/proof/build-proof.json"],
    { sensitive: true },
  );
});

test.each([undefined, "unknown"])("rejects pending provider %s", async (provider) => {
  const saved = createImageResult({
    lane,
    distribution: "debian",
    repositoryName: "gluster-debian",
    provider: provider ?? null,
  });
  await expect(
    selectLaneImageJobs({
      lane,
      runId,
      targets: [["debian", "debian", "gluster-debian"]],
      checkpoint: {
        images: {
          debian: {
            pending_publication: { destination: saved.image, digest: saved.digest, result: saved },
          },
        },
      },
      imageInputsMatch: jest.fn(),
      env: (_name, fallback) => fallback,
      run: jest.fn(),
      readFile: async () => "{}",
      log: jest.fn(),
    }),
  ).rejects.toThrow("no supported BuildKit provider");
});
