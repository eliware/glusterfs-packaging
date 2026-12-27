import { expect, jest, test } from "@jest/globals";

const copyStableRepository = jest.fn(async () => {});
const exportSigningKey = jest.fn(async () => {});
jest.unstable_mockModule("../../../src/sign/copy-stable-repository.mjs", () => ({
  default: copyStableRepository,
}));
jest.unstable_mockModule("../../../src/sign/repository/publication/export-key.mjs", () => ({
  default: exportSigningKey,
}));
const { default: publishSignedRepository } =
  await import("../../../src/sign/repository/publication.mjs");

test("copies the signed repository before exporting its public key", async () => {
  const options = {
    key: "release-key",
    versionDir: "/version",
    stableDir: "/stable",
    root: "/repo",
    environment: {},
    execute: jest.fn(),
    createDirectory: jest.fn(),
    removePath: jest.fn(),
    copy: jest.fn(),
    write: jest.fn(),
  };
  await publishSignedRepository(options);
  expect(copyStableRepository).toHaveBeenCalledWith({
    versionDir: "/version",
    stableDir: "/stable",
    removePath: options.removePath,
    createDirectory: options.createDirectory,
    copy: options.copy,
  });
  expect(exportSigningKey).toHaveBeenCalledWith({
    key: "release-key",
    environment: {},
    execute: options.execute,
    createDirectory: options.createDirectory,
    write: options.write,
    root: "/repo",
  });
});
