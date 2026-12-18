import { test } from "@jest/globals";
import { assertScriptParses } from "../../test-fixtures/script-test.mjs";

test("local-image-smoke.mjs parses without executing runtime side effects", async () => {
  await assertScriptParses("src/local-image/smoke.mjs");
});

import saved_path from "node:path";
import { jest as saved_jest, test as saved_test, expect as saved_expect } from "@jest/globals";
import saved_createFsPromisesMock from "../../test-fixtures/mocks/fs-promises.mjs";
const saved_fs = saved_createFsPromisesMock(saved_jest);
saved_jest.spyOn(console, "log").mockImplementation(() => {});
saved_jest.unstable_mockModule("node:fs/promises", () => saved_fs.api);
const { default: saved_buildLocalImage } =
  await import("../../src/local-image/build-stages/run.mjs");
const { default: saved_smokeTestLocalImage } = await import("../../src/local-image/smoke.mjs");
const { default: saved_publishLocalImage } = await import("../../src/local-image/publish/run.mjs");
const { default: saved_writeLocalImageResult } =
  await import("../../src/local-image/result/write/result.mjs");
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
saved_test("refactored local image stages preserve the previous DEB order", async () => {
  const directory = await saved_fs.api.mkdtemp("/tmp/gluster-image-deb-behavior-");
  const calls = [];
  const config = {
    image: "ghcr.io/eliware/debian12-gluster:11.2",
    packageFormat: "deb",
    distribution: "debian",
    dockerfile: "containers/debian12-gluster.Dockerfile",
    baseImage: "debian:12",
    baseImageDigest: "sha256:base-deb",
    version: "11.2",
    packagingCommit: "packaging",
    sourceRef: "v11.2",
    sourceCommit: "source",
    packageCandidate: "candidate-deb",
    packageProvenance: "provenance-deb",
    packageRepositoryRoot: "/repo-publication/debian/bookworm/amd64/11.2",
    packageSigningKeyRoot: "/repo-publication/keys",
    debRepoUrl: "https://example.test/debian",
    buildLog: saved_path.join(directory, "image-build.log"),
    validationFile: saved_path.join(directory, "container-validation.json"),
    outputFile: saved_path.join(directory, "image-result.json"),
    runtime: "docker",
    repoRoot: "/repo",
    conductorRunId: "run-deb-1",
    publishScript: "/repo/bin/publish-image.mjs",
    aliases: ["latest"],
    publishImage: true,
    log: () => {},
    loggedRun: async (command, args) => calls.push(["run", command, args]),
    loggedInteractive: async (command, args) => calls.push(["interactive", command, args]),
    run: async (_command, args) => ({
      stdout:
        args.at(-1) === config.baseImage
          ? JSON.stringify([`docker.io/library/debian@${config.baseImageDigest}`])
          : "ghcr.io/eliware/debian12-gluster@sha256:deb-digest\n",
    }),
  };
  await saved_fs.api.writeFile(config.validationFile, '{"passed":true}\n');
  try {
    await saved_buildLocalImage(config);
    await saved_smokeTestLocalImage(config);
    await saved_publishLocalImage(config);
    await saved_writeLocalImageResult(config);
    saved_expect(
      calls.map(([kind, command, args]) => [kind, command, saved_logicalPath(args[0])]),
    ).toEqual([
      ["run", "docker", "pull"],
      ["run", "docker", "build"],
      ["run", "node", "/repo/bin/container-smoke-deb.mjs"],
      ["interactive", "node", "/repo/bin/image-labels.mjs"],
      ["run", "docker", "tag"],
      ["interactive", "node", "/repo/bin/publish-image.mjs"],
      ["interactive", "node", "/repo/bin/publish-image.mjs"],
    ]);
    saved_expect(calls[1][2].slice(-5)).toEqual([
      "--build-arg",
      "GLUSTER_VERSION=11.2",
      "--build-arg",
      "DEB_REPO_URL=https://example.test/debian",
      "/repo",
    ]);
    saved_expect(JSON.parse(await saved_fs.api.readFile(config.outputFile, "utf8"))).toMatchObject({
      image: config.image,
      digest: "sha256:deb-digest",
      package_format: "deb",
      container_validation: {
        passed: true,
      },
    });
  } finally {
    await saved_fs.api.rm(directory, {
      recursive: true,
      force: true,
    });
  }
});
