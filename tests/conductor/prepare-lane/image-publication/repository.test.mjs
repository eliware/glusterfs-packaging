import { test, expect, jest } from "@jest/globals";
import resolveImagePublicationRepository from "../../../../src/conductor/prepare-lane/image-publication/repository.mjs";

const lane = { id: "lane1", version: "1", channel: "preview", format: "rpm" };
const setup = (overrides = {}) => ({
  lane,
  packageCheckpoint: null,
  packageRecord: { candidate_id: "p1" },
  env: (key, fallback) => (key === "PUBLISH_ROOT" ? "/publish" : fallback),
  packageRepositoryUrl: jest.fn(() => "/packages/preview/"),
  packageCandidateForPublication: jest.fn(() => "p1"),
  publishedRepositoryPath: () => "/publish/repo/repodata/repomd.xml",
  ...overrides,
});

test("resolves the package repository, candidate, provenance, and signing paths", () => {
  const input = setup();
  expect(resolveImagePublicationRepository(input)).toEqual({
    packageProvenanceUrl: "https://glusterfs.eliware.org/packages/preview/provenance.json",
    publishedCandidate: "p1",
    packageRepositoryRoot: "/publish/repo",
    packageSigningKeyRoot: "/publish/keys",
    rpmRepoUrl: "https://glusterfs.eliware.org/packages/preview/",
    debRepository: "https://glusterfs.eliware.org/packages/preview/",
  });
});

test("uses a checkpoint repository and rejects roots outside publication", () => {
  const input = setup({
    packageCheckpoint: { repository: "/published/", published_root: "/publish/repo" },
    env: (key, fallback) => (key === "PUBLISH_ROOT" ? "/publish" : fallback),
  });
  expect(resolveImagePublicationRepository(input).packageRepositoryRoot).toBe("/publish/repo");
  expect(() =>
    resolveImagePublicationRepository(
      setup({ publishedRepositoryPath: () => "/other/repo/repodata/repomd.xml" }),
    ),
  ).toThrow("package repository is outside PUBLISH_ROOT");
});

test("uses the stable repository path for stable lanes", () => {
  const packageRepositoryUrl = jest.fn((_lane, candidate) => `/packages/${candidate}/`);
  const input = setup({ lane: { ...lane, channel: "stable" }, packageRepositoryUrl });
  expect(resolveImagePublicationRepository(input).rpmRepoUrl).toBe(
    "https://glusterfs.eliware.org/packages/stable/",
  );
  expect(packageRepositoryUrl).toHaveBeenCalledWith(input.lane, "stable");
});

test("derives a DEB repository root from its release metadata path", () => {
  const input = setup({
    lane: { ...lane, format: "deb" },
    publishedRepositoryPath: () => "/publish/debian/bookworm/dists/stable/Release",
  });
  expect(resolveImagePublicationRepository(input).packageRepositoryRoot).toBe(
    "/publish/debian/bookworm",
  );
});
