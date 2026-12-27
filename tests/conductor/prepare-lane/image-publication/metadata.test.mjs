import { test, expect, jest } from "@jest/globals";
import path from "node:path";
import verifyImagePublicationMetadata from "../../../../src/conductor/prepare-lane/image-publication/metadata.mjs";

const lane = { id: "lane1", format: "rpm" };
const setup = (overrides = {}) => ({
  lane,
  packageCheckpoint: null,
  skipPublication: false,
  publishedRepositoryPath: () => "/publish/repo/repodata/repomd.xml",
  exists: jest.fn(async () => true),
  run: jest.fn(async () => ({ stdout: "sha256:meta file\n" })),
  log: jest.fn(),
  ...overrides,
});

test("verifies RPM metadata and returns its SHA256", async () => {
  const input = setup();
  await expect(verifyImagePublicationMetadata(input)).resolves.toEqual({
    publishedRpmMetadataSha256: "sha256:meta",
  });
  expect(input.run).toHaveBeenCalledWith("sha256sum", ["/publish/repo/repodata/repomd.xml"], {
    capture: true,
  });
});

test("verifies DEB metadata at an explicit root", async () => {
  const input = setup({
    lane: { ...lane, format: "deb" },
    packageCheckpoint: { published_root: "/explicit-root" },
  });
  await expect(verifyImagePublicationMetadata(input)).resolves.toEqual({});
  expect(input.exists).toHaveBeenCalledWith(path.join("/explicit-root", "dists/stable/Release"));
  expect(input.run).not.toHaveBeenCalled();
});

test("verifies RPM metadata at an explicit root", async () => {
  const input = setup({ packageCheckpoint: { published_root: "/explicit-root" } });
  await verifyImagePublicationMetadata(input);
  expect(input.exists).toHaveBeenCalledWith(path.join("/explicit-root", "repodata/repomd.xml"));
});

test("skips checks when publication is disabled and rejects missing metadata", async () => {
  const skipped = setup({ skipPublication: true, exists: jest.fn(async () => false) });
  await expect(verifyImagePublicationMetadata(skipped)).resolves.toEqual({});
  expect(skipped.exists).not.toHaveBeenCalled();
  await expect(
    verifyImagePublicationMetadata(setup({ exists: jest.fn(async () => false) })),
  ).rejects.toThrow("published package metadata is missing");
});
