import { test, expect, jest } from "@jest/globals";
import path from "node:path";
import selectLaneImageJobs from "../../src/conductor/select-lane-image-jobs.mjs";

const lane = { id: "lane1", version: "1" };
const targets = [
  ["debian", "debian", "gluster-debian"],
  ["oracle", "oracle", "gluster-oracle"],
];

test("rebuilds when image provenance verification fails", async () => {
  const imageInputsMatch = jest.fn(() => false);
  const result = await selectLaneImageJobs({
    lane,
    targets: [targets[0]],
    checkpoint: { images: { debian: { provenance: "/proof" } } },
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

test("reuses a valid image checkpoint and queues stale targets", async () => {
  const image = { image: "repo:tag" };
  const imageInputsMatch = jest.fn(({ distribution }) => distribution === "debian");
  const result = await selectLaneImageJobs({
    lane,
    targets,
    checkpoint: {
      package: { candidate_id: "p1" },
      images: { debian: { provenance: "/proof", result: image } },
    },
    imageInputsMatch,
    run: async () => {},
    repoRoot: "/repo",
    readFile: async () =>
      JSON.stringify({
        record: {
          kind: "image",
          image: "ghcr.io/eliware/gluster-debian:1",
          source: {},
          distribution: "debian",
        },
      }),
    env: () => "/publish",
    exists: async () => true,
    log: jest.fn(),
  });
  expect(result.images).toEqual([image]);
  expect(result.imageJobs).toEqual([
    { distribution: "oracle", baseKey: "oracle", repositoryName: "gluster-oracle" },
  ]);
  expect(imageInputsMatch).toHaveBeenCalledWith(
    expect.objectContaining({ packageCandidate: "p1", provenanceExists: true }),
  );
});

test("verifies direct image proof signatures before reusing a checkpoint", async () => {
  const digest = `sha256:${"a".repeat(64)}`;
  const run = jest.fn(async () => {});
  const result = await selectLaneImageJobs({
    lane: { ...lane, sourceCommit: "abc" },
    targets: [["debian", "debian", "gluster-debian"]],
    checkpoint: {
      package: { candidate_id: "p1" },
      images: {
        debian: {
          provenance: "/proof",
          result: { image: "ghcr.io/eliware/gluster-debian:1", digest },
        },
      },
    },
    imageInputsMatch: ({ provenanceExists }) => provenanceExists,
    run,
    repoRoot: "/repo",
    readFile: async () =>
      JSON.stringify({
        record: {
          kind: "image",
          image: "ghcr.io/eliware/gluster-debian:1",
          digest,
          source: { commit: "abc" },
          distribution: "debian",
          build: { provider: "buildkit", manifest_digest: digest },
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
    lane: { ...lane, sourceCommit: "abc" },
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
    checkpoint: { package_candidate: "pending" },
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
  const imageInputsMatch = jest.fn(() => true);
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
  expect(result.images).toEqual([image]);
});
test("reconciles an uncertain publication before queuing an image build", async () => {
  const digest = `sha256:${"a".repeat(64)}`;
  const expectedImage = "ghcr.io/eliware/gluster-debian:1";
  const recoveredResult = {
    image: expectedImage,
    digest,
    distribution: "debian",
    source_commit: "abc",
    build: { provider: "buildkit", request_id: "1234567890124", manifest_digest: digest },
    build_proof_dir: "/work/proof",
  };
  const run = jest.fn(async (_command, args) =>
    args.includes("--config")
      ? { stdout: JSON.stringify({ os: "linux", architecture: "amd64", config: { Labels: {} } }) }
      : { stdout: `${digest} linux/amd64` },
  );
  const result = await selectLaneImageJobs({
    lane: { ...lane, sourceCommit: "abc" },
    targets: [["debian", "debian", "gluster-debian"]],
    checkpoint: {
      images: {
        debian: {
          pending_publication: {
            destination: expectedImage,
            digest,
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
  expect(result.imageJobs).toEqual([
    {
      distribution: "debian",
      baseKey: "debian",
      repositoryName: "gluster-debian",
      recoveredResult,
    },
  ]);
  expect(run).toHaveBeenCalledWith(
    "gpg",
    ["--batch", "--verify", "/work/proof/build-proof.json.asc", "/work/proof/build-proof.json"],
    { sensitive: true },
  );
});
test("stops recovery when a pending image proof is missing or disagrees", async () => {
  const digest = `sha256:${"a".repeat(64)}`;
  const expectedImage = "ghcr.io/eliware/gluster-debian:1";
  const result = {
    image: expectedImage,
    distribution: "debian",
    source_commit: "abc",
    build: { provider: "buildkit", request_id: "123", manifest_digest: digest },
  };
  const select = (pendingPublication, readFile) =>
    selectLaneImageJobs({
      lane: { ...lane, sourceCommit: "abc" },
      targets: [["debian", "debian", "gluster-debian"]],
      checkpoint: { images: { debian: { pending_publication: pendingPublication } } },
      imageInputsMatch: jest.fn(),
      env: (_name, fallback) => fallback,
      run: jest.fn(),
      readFile,
      log: jest.fn(),
    });
  const pending = { destination: expectedImage, digest, result };
  await expect(select(pending, async () => "{}")).rejects.toThrow("no readable signed build proof");
  await expect(
    select({ ...pending, result: { ...result, build_proof_dir: "/work/proof" } }, async () => "{}"),
  ).rejects.toThrow("does not match its result");
});
test("reconciles historical pending publication records without a direct build proof", async () => {
  const digest = `sha256:${"a".repeat(64)}`;
  const image = "ghcr.io/eliware/gluster-debian:1";
  const run = jest.fn(async (_command, args) =>
    args.includes("--config")
      ? { stdout: JSON.stringify({ os: "linux", architecture: "amd64", config: { Labels: {} } }) }
      : { stdout: `${digest} linux/amd64` },
  );
  const result = await selectLaneImageJobs({
    lane: { ...lane, sourceCommit: "abc" },
    targets: [["debian", "debian", "gluster-debian"]],
    checkpoint: {
      images: {
        debian: {
          pending_publication: {
            destination: image,
            digest,
            result: {
              image,
              distribution: "debian",
              source_commit: "abc",
              build: { manifest_digest: digest },
            },
          },
        },
      },
    },
    imageInputsMatch: jest.fn(),
    env: (_name, fallback) => fallback,
    run,
    log: jest.fn(),
  });
  expect(result.imageJobs[0].recoveredResult.digest).toBe(digest);
  expect(run.mock.calls.some(([command]) => command === "gpg")).toBe(false);
});
