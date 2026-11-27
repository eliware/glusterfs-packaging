import { test, expect, jest } from "@jest/globals";
import path from "node:path";
import prepareLaneImagePublication from "../../../src/conductor/prepare-lane/image-publication.mjs";

const lane = { id: "lane1", version: "1", channel: "preview", format: "rpm" };
const setup = (overrides = {}) => ({
  lane,
  packageCheckpoint: null,
  packageRecord: { candidate_id: "p1" },
  skipPublication: false,
  env: (_key, fallback) => fallback,
  packageRepositoryUrl: () => "/packages/preview/",
  packageCandidateForPublication: () => "p1",
  publishedRepositoryPath: () => "/publish/repo/repomd.xml",
  exists: async () => true,
  run: jest.fn(async () => ({ stdout: "sha256:meta file\n" })),
  log: jest.fn(),
  ...overrides,
});

test("prepares RPM image publication metadata", async () => {
  const input = setup();
  await expect(prepareLaneImagePublication(input)).resolves.toMatchObject({
    packageProvenanceUrl: "https://glusterfs.eliware.org/packages/preview/provenance.json",
    publishedCandidate: "p1",
    publishedRpmMetadataSha256: "sha256:meta",
  });
  expect(input.run).toHaveBeenCalledWith("sha256sum", ["/publish/repo/repomd.xml"], {
    capture: true,
  });
});

test("supports DEB metadata and published package roots", async () => {
  const input = setup({
    lane: { ...lane, format: "deb" },
    packageCheckpoint: { repository: "/published/", published_root: "/published-root" },
  });
  const result = await prepareLaneImagePublication(input);
  expect(result.debRepository).toContain("/published/");
  expect(result.publishedRpmMetadataSha256).toBeUndefined();
});

test("resolves RPM metadata from an explicit published root", async () => {
  const input = setup({
    packageCheckpoint: { published_root: "/explicit-root" },
  });
  await prepareLaneImagePublication(input);
  expect(input.run).toHaveBeenCalledWith(
    "sha256sum",
    [path.join("/explicit-root", "repodata/repomd.xml")],
    { capture: true },
  );
});

test("skips package verification when publication is disabled", async () => {
  const input = setup({ skipPublication: true, exists: async () => false });
  await prepareLaneImagePublication(input);
  expect(input.run).not.toHaveBeenCalled();
});

test("uses the stable repository path for stable lanes", async () => {
  const packageRepositoryUrl = jest.fn((_lane, candidate) => `/packages/${candidate}/`);
  const input = setup({
    lane: { ...lane, channel: "stable" },
    packageCheckpoint: null,
    packageRepositoryUrl,
  });
  const result = await prepareLaneImagePublication(input);
  expect(packageRepositoryUrl).toHaveBeenCalledWith(input.lane, "stable");
  expect(result.rpmRepoUrl).toBe("https://glusterfs.eliware.org/packages/stable/");
});

test("rejects missing published package metadata", async () => {
  await expect(prepareLaneImagePublication(setup({ exists: async () => false }))).rejects.toThrow(
    "published package metadata is missing",
  );
});
