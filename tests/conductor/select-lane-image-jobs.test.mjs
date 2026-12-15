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
