import { expect, test, jest } from "@jest/globals";
import reuseImageCheckpoint from "../../../src/conductor/select-lane-image-jobs/checkpoint.mjs";

const lane = { id: "lane1", version: "1", sourceCommit: "a".repeat(40) };

test("rejects an incomplete direct build checkpoint before reuse", async () => {
  const imageInputsMatch = jest.fn(() => true);
  const result = await reuseImageCheckpoint({
    imageCheckpoint: { result: { build: { provider: "buildkit" } } },
    checkpoint: {},
    lane,
    runId: "1234567890123",
    packagingCommit: "b".repeat(40),
    distribution: "debian",
    baseKey: "debian",
    expectedImage: "ghcr.io/eliware/gluster-debian:1",
    imageInputsMatch,
    env: (_name, fallback) => fallback,
    exists: async () => false,
    run: jest.fn(),
    readFile: jest.fn(),
    repoRoot: "/repo",
  });
  expect(result).toBe(false);
  expect(imageInputsMatch).not.toHaveBeenCalled();
});

test("rejects a checkpoint with an unsupported build provider", async () => {
  const imageInputsMatch = jest.fn(() => true);
  const result = await reuseImageCheckpoint({
    imageCheckpoint: { result: { build: { provider: "unknown" } } },
    checkpoint: {},
    lane,
    runId: "1234567890123",
    packagingCommit: "b".repeat(40),
    distribution: "debian",
    baseKey: "debian",
    expectedImage: "ghcr.io/eliware/gluster-debian:1",
    imageInputsMatch,
    env: (_name, fallback) => fallback,
    exists: async () => false,
    run: jest.fn(),
    readFile: jest.fn(),
    repoRoot: "/repo",
  });
  expect(result).toBe(false);
  expect(imageInputsMatch).not.toHaveBeenCalled();
});

test("reuses signed published images across revisions only with matching proof", async () => {
  const { default: create } = await import("../../../test-fixtures/image-result.mjs");
  const target = { ...lane, format: "deb" };
  const result = create({ lane: target, distribution: "debian", repositoryName: "gluster-debian" });
  const record = {
    kind: "image",
    lane: lane.id,
    image: result.image,
    distribution: "debian",
    source: { commit: lane.sourceCommit },
    digest: result.digest,
    build: result.build,
    run_id: result.run_id,
    packaging_commit: result.packaging_commit,
    package_provenance: result.package_provenance,
  };
  const options = {
    imageCheckpoint: {
      status: "published",
      provenance: `/metadata/runs/${result.run_id}/${lane.id}/debian/provenance.json`,
      result,
    },
    checkpoint: {},
    lane: target,
    runId: "555",
    packagingCommit: "e".repeat(40),
    distribution: "debian",
    baseKey: "debian",
    expectedImage: result.image,
    imageInputsMatch: ({ provenanceExists }) => provenanceExists,
    env: () => "/repo",
    exists: async () => true,
    run: jest.fn(),
    readFile: async (file) =>
      JSON.stringify(file.endsWith("build-proof.json") ? result.build : { record }),
    repoRoot: "/repo",
  };
  expect(await reuseImageCheckpoint(options)).toBe(true);
  for (const change of [
    { run_id: "wrong" },
    { lane: "wrong" },
    { build: null },
    { packaging_commit: "wrong" },
    { package_provenance: "wrong" },
  ]) {
    expect(
      await reuseImageCheckpoint({
        ...options,
        readFile: async (file) =>
          JSON.stringify(
            file.endsWith("build-proof.json") ? result.build : { record: { ...record, ...change } },
          ),
      }),
    ).toBe(false);
  }
  expect(
    await reuseImageCheckpoint({ ...options, readFile: async () => JSON.stringify({ record }) }),
  ).toBe(false);
});
