import { afterEach, test, expect, jest } from "@jest/globals";
import publishLocalImage from "../../../src/local-image/publish/run.mjs";

const originalRuntime = process.env.CONTAINER_RUNTIME;
const setup = (overrides = {}) => ({
  runtime: "podman",
  image: "ghcr.io/example/gluster:11.2",
  aliases: [],
  publishImage: false,
  publishScript: "/repo/bin/publish-image.mjs",
  loggedRun: jest.fn(async () => {}),
  loggedInteractive: jest.fn(async () => {}),
  ...overrides,
});

afterEach(() => {
  if (originalRuntime === undefined) delete process.env.CONTAINER_RUNTIME;
  else process.env.CONTAINER_RUNTIME = originalRuntime;
});

test("tags aliases and skips publication when publication is disabled", async () => {
  const input = setup({ aliases: ["latest", "stable"] });
  await publishLocalImage(input);
  expect(input.loggedRun).toHaveBeenNthCalledWith(1, "podman", [
    "tag",
    input.image,
    "ghcr.io/example/gluster:latest",
  ]);
  expect(input.loggedRun).toHaveBeenNthCalledWith(2, "podman", [
    "tag",
    input.image,
    "ghcr.io/example/gluster:stable",
  ]);
  expect(input.loggedInteractive).not.toHaveBeenCalled();
});

test("publishes the main image and each alias", async () => {
  const input = setup({ aliases: ["latest", "stable"], publishImage: true });
  await publishLocalImage(input);
  expect(input.loggedInteractive).toHaveBeenNthCalledWith(
    1,
    "node",
    [input.publishScript, input.image],
    { env: expect.objectContaining({ CONTAINER_RUNTIME: "podman" }) },
  );
  expect(input.loggedInteractive).toHaveBeenNthCalledWith(
    2,
    "node",
    [input.publishScript, "ghcr.io/example/gluster:latest"],
    { env: expect.objectContaining({ CONTAINER_RUNTIME: "podman" }) },
  );
  expect(input.loggedInteractive).toHaveBeenNthCalledWith(
    3,
    "node",
    [input.publishScript, "ghcr.io/example/gluster:stable"],
    { env: expect.objectContaining({ CONTAINER_RUNTIME: "podman" }) },
  );
});

test("publishes one image without aliases", async () => {
  const input = setup({ publishImage: true });
  await publishLocalImage(input);
  expect(input.loggedRun).not.toHaveBeenCalled();
  expect(input.loggedInteractive).toHaveBeenCalledTimes(1);
});

import saved_path from "node:path";
import { jest as saved_jest, test as saved_test, expect as saved_expect } from "@jest/globals";
import saved_createFsPromisesMock from "../../../test-fixtures/mocks/fs-promises.mjs";
const saved_fs = saved_createFsPromisesMock(saved_jest);
saved_jest.spyOn(console, "log").mockImplementation(() => {});
saved_jest.unstable_mockModule("node:fs/promises", () => saved_fs.api);
const { default: saved_buildLocalImage } =
  await import("../../../src/local-image/build-stages/run.mjs");
const { default: saved_smokeTestLocalImage } = await import("../../../src/local-image/smoke.mjs");
const { default: saved_publishLocalImage } =
  await import("../../../src/local-image/publish/run.mjs");
const { default: saved_writeLocalImageResult } =
  await import("../../../src/local-image/result/write/result.mjs");
const { default: saved_writePendingImagePublication } =
  await import("../../../src/local-image/result/pending.mjs");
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
saved_test("refactored local image stages preserve the previous RPM order", async () => {
  const directory = await saved_fs.api.mkdtemp("/tmp/gluster-image-behavior-");
  const calls = [];
  const config = {
    image: "ghcr.io/eliware/centos10-gluster:11.2",
    packageFormat: "rpm",
    distribution: "centos-stream",
    dockerfile: "containers/centos10-gluster.Dockerfile",
    baseImage: "quay.io/centos/centos:stream10",
    baseImageDigest: "sha256:base",
    version: "11.2",
    packagingCommit: "packaging",
    sourceRef: "v11.2",
    sourceCommit: "source",
    packageCandidate: "candidate",
    packageProvenance: "provenance",
    packageRepositoryRoot: "/repo-publication/el10/x86_64/11.2",
    packageSigningKeyRoot: "/repo-publication/keys",
    rpmRepoUrl: "https://example.test/el10",
    rpmMetadataSha256: "metadata",
    buildLog: saved_path.join(directory, "image-build.log"),
    validationFile: saved_path.join(directory, "container-validation.json"),
    outputFile: saved_path.join(directory, "image-result.json"),
    runtime: "docker",
    repoRoot: "/repo",
    conductorRunId: "run-1",
    publishScript: "/repo/bin/publish-image.mjs",
    aliases: ["latest"],
    publishImage: true,
    log: () => {},
    loggedRun: async (command, args) => calls.push(["run", command, args]),
    loggedInteractive: async (command, args) => calls.push(["interactive", command, args]),
    run: async (_command, args) => ({
      stdout:
        args.at(-1) === config.baseImage
          ? JSON.stringify([`quay.io/centos/centos@${config.baseImageDigest}`])
          : "ghcr.io/eliware/centos10-gluster@sha256:digest\n",
    }),
  };
  await saved_fs.api.writeFile(config.validationFile, '{"passed":true}\n');
  try {
    await saved_buildLocalImage(config);
    await saved_smokeTestLocalImage(config);
    await saved_writePendingImagePublication(config);
    await saved_publishLocalImage(config);
    await saved_writeLocalImageResult(config);
    saved_expect(
      calls.map(([kind, command, args]) => [kind, command, saved_logicalPath(args[0])]),
    ).toEqual([
      ["run", "docker", "pull"],
      ["run", "docker", "build"],
      ["run", "node", "/repo/bin/container-smoke.mjs"],
      ["interactive", "node", "/repo/bin/image-labels.mjs"],
      ["run", "docker", "tag"],
      ["interactive", "node", "/repo/bin/publish-image.mjs"],
      ["interactive", "node", "/repo/bin/publish-image.mjs"],
    ]);
    saved_expect(calls[0][2]).toEqual(["pull", config.baseImage]);
    saved_expect(calls[1][2]).toEqual([
      "build",
      "--build-context",
      "package-repository=/repo-publication/el10/x86_64/11.2",
      "--build-context",
      "repository-key=/repo-publication/keys",
      "--file",
      config.dockerfile,
      "--tag",
      config.image,
      "--build-arg",
      "BASE_IMAGE=quay.io/centos/centos:stream10",
      "--build-arg",
      "BASE_IMAGE_RESOLVED=quay.io/centos/centos:stream10@sha256:base",
      "--build-arg",
      "BASE_IMAGE_DIGEST=sha256:base",
      "--build-arg",
      "DISTRIBUTION=centos-stream",
      "--build-arg",
      "PACKAGING_COMMIT=packaging",
      "--build-arg",
      "SOURCE_REF=v11.2",
      "--build-arg",
      "SOURCE_COMMIT=source",
      "--build-arg",
      "PACKAGE_CANDIDATE=candidate",
      "--build-arg",
      "PACKAGE_PROVENANCE=provenance",
      "--build-arg",
      "RELEASE_VERSION=11.2",
      "--build-arg",
      "RPM_REPO_URL=https://example.test/el10",
      "--build-arg",
      "RPM_METADATA_SHA256=metadata",
      "/repo",
    ]);
    saved_expect(JSON.parse(await saved_fs.api.readFile(config.outputFile, "utf8"))).toMatchObject({
      image: config.image,
      digest: "sha256:digest",
      container_validation: {
        passed: true,
      },
    });
    await saved_expect(
      saved_fs.api.readFile(`${config.outputFile}.pending`, "utf8"),
    ).rejects.toThrow();
  } finally {
    await saved_fs.api.rm(directory, {
      recursive: true,
      force: true,
    });
  }
});
