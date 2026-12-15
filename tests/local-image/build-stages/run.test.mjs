import { test, expect, jest } from "@jest/globals";
import path from "node:path";

const fs = {
  mkdir: jest.fn(async () => {}),
  writeFile: jest.fn(async () => {}),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: buildLocalImage } = await import("../../../src/local-image/build-stages/run.mjs");

const config = (overrides = {}) => ({
  buildLog: "/build/logs/image.log",
  baseImage: "debian:12",
  baseImageDigest: "sha256:base",
  image: "ghcr.io/example/gluster:11.2",
  runtime: "podman",
  dockerfile: "containers/gluster.Dockerfile",
  distribution: "debian",
  packagingCommit: "packaging-sha",
  sourceRef: "v11.2",
  sourceCommit: "source-sha",
  packageCandidate: "debian-stable-11.2",
  packageProvenance: "provenance.json",
  packageRepositoryRoot: "/repo/published/packages",
  packageSigningKeyRoot: "/repo/published/keys",
  packageFormat: "rpm",
  version: "11.2",
  rpmRepoUrl: "https://repo.example/rpm",
  rpmMetadataSha256: "metadata-sha",
  repoRoot: "/repo",
  log: jest.fn(),
  loggedRun: jest.fn(async () => {}),
  run: jest.fn(async () => ({ stdout: JSON.stringify(["docker.io/library/debian@sha256:base"]) })),
  ...overrides,
});

test("prepares a build log, pulls the base image, and runs the image build", async () => {
  const input = config();
  await buildLocalImage(input);
  expect(fs.mkdir).toHaveBeenCalledWith(path.dirname(input.buildLog), { recursive: true });
  expect(fs.writeFile).toHaveBeenCalledWith(input.buildLog, "");
  expect(input.loggedRun).toHaveBeenNthCalledWith(1, "podman", ["pull", "debian:12"]);
  expect(input.loggedRun.mock.calls[1][0]).toBe("podman");
  expect(input.loggedRun.mock.calls[1][1]).toContain("/repo");
  expect(input.log).toHaveBeenCalledWith("[local-image] pulling current base image debian:12");
  expect(input.log).toHaveBeenCalledWith(
    "[local-image] building ghcr.io/example/gluster:11.2 from debian:12@sha256:base",
  );
});

test("rejects pinned base image references after preparing the log", async () => {
  await expect(buildLocalImage(config({ baseImage: "debian:12@sha256:pinned" }))).rejects.toThrow(
    "base image must use a moving tag without a digest pin: debian:12@sha256:pinned",
  );
  expect(fs.writeFile).toHaveBeenCalledWith("/build/logs/image.log", "");
});

test("rejects a base image whose pulled digest changed", async () => {
  const input = config({ run: async () => ({ stdout: '["debian@sha256:other"]' }) });
  await expect(buildLocalImage(input)).rejects.toThrow("base image digest changed");
  expect(input.loggedRun).toHaveBeenCalledTimes(1);
});
