import { test, expect, jest } from "@jest/globals";
import prepareLaneImagePublication from "../../../src/conductor/prepare-lane/image-publication.mjs";

test("assembles repository and verified metadata results for a lane", async () => {
  const run = jest.fn(async () => ({ stdout: "sha256:meta file\n" }));
  const result = await prepareLaneImagePublication({
    lane: { id: "lane1", version: "1", channel: "preview", format: "rpm" },
    packageCheckpoint: null,
    packageRecord: { candidate_id: "candidate-1" },
    skipPublication: false,
    env: (key, fallback) => (key === "PUBLISH_ROOT" ? "/publish" : fallback),
    packageRepositoryUrl: () => "/packages/preview/",
    packageCandidateForPublication: () => "candidate-1",
    publishedRepositoryPath: () => "/publish/repo/repodata/repomd.xml",
    exists: async () => true,
    run,
    log: jest.fn(),
  });
  expect(result).toMatchObject({
    packageProvenanceUrl: "https://glusterfs.eliware.org/packages/preview/provenance.json",
    packageRepositoryRoot: "/publish/repo",
    publishedRpmMetadataSha256: "sha256:meta",
  });
  expect(run).toHaveBeenCalledTimes(1);
});

test("returns both repository fields and metadata when publication checks are skipped", async () => {
  await expect(
    prepareLaneImagePublication({
      lane: { id: "lane1", version: "1", channel: "stable", format: "deb" },
      packageCheckpoint: { repository: "/published/", published_root: "/publish/repo" },
      packageRecord: {},
      skipPublication: true,
      env: (key, fallback) => (key === "PUBLISH_ROOT" ? "/publish" : fallback),
      packageRepositoryUrl: () => "/unused/",
      packageCandidateForPublication: () => "candidate-2",
      publishedRepositoryPath: () => "/unused/Release",
      exists: async () => false,
      run: jest.fn(),
      log: jest.fn(),
    }),
  ).resolves.toMatchObject({
    debRepository: "https://glusterfs.eliware.org/published/",
    packageRepositoryRoot: "/publish/repo",
    publishedCandidate: "candidate-2",
  });
});
