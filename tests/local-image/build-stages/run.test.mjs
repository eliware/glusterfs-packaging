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

import { jest as saved_jest, test as saved_test, expect as saved_expect } from "@jest/globals";
import saved_createFsPromisesMock from "../../../test-fixtures/mocks/fs-promises.mjs";
const saved_fs = saved_createFsPromisesMock(saved_jest);
saved_jest.spyOn(console, "log").mockImplementation(() => {});
saved_jest.unstable_mockModule("node:fs/promises", () => saved_fs.api);
const { default: saved_smokeTestLocalImage } = await import("../../../src/local-image/smoke.mjs");
const saved_logicalPath = (value) => String(value).replaceAll("\\", "/");
saved_test.each([
  ["epel10-stable", "rpm", "centos-stream", "container-smoke.mjs"],
  ["epel10-rolling", "rpm", "centos-stream", "container-smoke.mjs"],
  ["debian-stable", "deb", "debian", "container-smoke-deb.mjs"],
  ["debian-rolling", "deb", "debian", "container-smoke-deb.mjs"],
  ["ubuntu-stable", "deb", "ubuntu", "container-smoke-deb.mjs"],
  ["ubuntu-rolling", "deb", "ubuntu", "container-smoke-deb.mjs"],
])(
  "uses the host Node smoke runner for the %s image lane",
  async (lane, packageFormat, distribution, smokeFile) => {
    const calls = [];
    const config = {
      packageFormat,
      distribution,
      image: `example/${lane}:test`,
      repoRoot: "/repo",
      runtime: "docker",
      validationFile: "/tmp/validation.json",
      conductorRunId: `run-${lane}`,
      loggedRun: async (command, args) => calls.push([command, args]),
      loggedInteractive: async (command, args) => calls.push([command, args]),
    };
    await saved_smokeTestLocalImage(config);
    saved_expect([calls[0][0], calls[0][1].map(saved_logicalPath)]).toEqual([
      "node",
      [`/repo/bin/${smokeFile.replace("container-smoke", "container-smoke")}`],
    ]);
  },
);
saved_test("a smoke-test failure stops before label verification or publication", async () => {
  const calls = [];
  const config = {
    packageFormat: "deb",
    repoRoot: "/repo",
    image: "ghcr.io/eliware/ubuntu24-gluster:11.2",
    distribution: "ubuntu",
    runtime: "docker",
    validationFile: "/tmp/validation.json",
    conductorRunId: "run-failure-1",
    loggedRun: async (command, args) => {
      calls.push(["run", command, args]);
      throw new Error("simulated smoke failure");
    },
    loggedInteractive: async (command, args) => calls.push(["interactive", command, args]),
  };
  await saved_expect(saved_smokeTestLocalImage(config)).rejects.toThrow("simulated smoke failure");
  saved_expect(calls).toHaveLength(1);
  saved_expect(calls[0][1]).toBe("node");
  saved_expect(saved_logicalPath(calls[0][2][0])).toBe("/repo/bin/container-smoke-deb.mjs");
});
