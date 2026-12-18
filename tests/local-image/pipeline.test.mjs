import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const readEnv = jest.fn((name, fallback = "") => settings[name] ?? fallback);
const requireValue = jest.fn((name, value) => {
  if (!value) throw new Error(`${name} is required`);
  return value;
});
const execute = jest.fn(async () => ({ stdout: "" }));
const executeInteractive = jest.fn(async () => {});
const tempDirectory = jest.fn(async () => "/tmp/image-work");
const build = jest.fn(async () => {});
const smoke = jest.fn(async () => {});
const publish = jest.fn(async () => {});
const writeResult = jest.fn(async () => {});
const writePending = jest.fn(async () => {});
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    env: readEnv,
    repoRoot: "/repo",
    run: execute,
    runInteractive: executeInteractive,
    tempDir: tempDirectory,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: readEnv,
    repoRoot: "/repo",
    run: execute,
    runInteractive: executeInteractive,
    tempDir: tempDirectory,
  }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({
    env: readEnv,
    repoRoot: "/repo",
    run: execute,
    runInteractive: executeInteractive,
    tempDir: tempDirectory,
  }))()["run"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    env: readEnv,
    repoRoot: "/repo",
    run: execute,
    runInteractive: executeInteractive,
    tempDir: tempDirectory,
  }))()["runInteractive"],
}));
jest.unstable_mockModule("../../src/lib/temp-dir.mjs", () => ({
  default: (() => ({
    env: readEnv,
    repoRoot: "/repo",
    run: execute,
    runInteractive: executeInteractive,
    tempDir: tempDirectory,
  }))()["tempDir"],
}));
jest.unstable_mockModule("../../src/local-image/config.mjs", () => ({ default: requireValue }));
jest.unstable_mockModule("../../src/local-image/build-stages/run.mjs", () => ({
  default: (() => ({ buildLocalImage: build }))()["buildLocalImage"],
}));
jest.unstable_mockModule("../../src/local-image/smoke.mjs", () => ({ default: smoke }));
jest.unstable_mockModule("../../src/local-image/publish/run.mjs", () => ({
  default: (() => ({
    publishLocalImage: publish,
  }))()["publishLocalImage"],
}));
jest.unstable_mockModule("../../src/local-image/result/pending.mjs", () => ({
  default: (() => ({
    writeLocalImageResult: writeResult,
    writePendingImagePublication: writePending,
  }))()["writePendingImagePublication"],
}));
jest.unstable_mockModule("../../src/local-image/result/write/result.mjs", () => ({
  default: (() => ({
    writeLocalImageResult: writeResult,
    writePendingImagePublication: writePending,
  }))()["writeLocalImageResult"],
}));
const { default: buildPublishLocalImage } = await import("../../src/local-image/pipeline.mjs");

const requiredSettings = {
  IMAGE_RESULT: "/results/image.json",
  IMAGE: "ghcr.io/eliware/gluster:11.2",
  PACKAGE_FORMAT: "rpm",
  DISTRIBUTION: "centos-stream",
  DOCKERFILE: "containers/gluster.Dockerfile",
  BASE_IMAGE: "centos:stream10",
  BASE_IMAGE_DIGEST: "sha256:base",
  VERSION: "11.2",
  PACKAGING_COMMIT: "packaging",
  SOURCE_REF: "v11.2",
  SOURCE_COMMIT: "source",
  PACKAGE_CANDIDATE: "candidate",
  PACKAGE_PROVENANCE: "provenance.json",
  PACKAGE_REPOSITORY_ROOT: "/repo/published/packages",
  PACKAGE_SIGNING_KEY_ROOT: "/repo/published/keys",
  CONDUCTOR_RUN_ID: "run-1",
};

const reset = () => {
  for (const key of Object.keys(settings)) delete settings[key];
  Object.assign(settings, requiredSettings);
  for (const method of [
    readEnv,
    requireValue,
    execute,
    executeInteractive,
    tempDirectory,
    build,
    smoke,
    publish,
    writeResult,
    writePending,
  ])
    method.mockClear();
  execute.mockResolvedValue({ stdout: "" });
  executeInteractive.mockResolvedValue(undefined);
  tempDirectory.mockResolvedValue("/tmp/image-work");
  for (const method of [build, smoke, publish, writeResult, writePending])
    method.mockResolvedValue(undefined);
  requireValue.mockImplementation((name, value) => {
    if (!value) throw new Error(`${name} is required`);
    return value;
  });
};
reset();

afterEach(reset);

test("runs the local image pipeline and prepares logging helpers", async () => {
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await buildPublishLocalImage();
  const config = build.mock.calls[0][0];
  expect(config).toMatchObject({
    image: requiredSettings.IMAGE,
    packageFormat: "rpm",
    aliases: [],
    publishImage: true,
    validationFile: path.join("/tmp/image-work", "container-validation.json"),
    publishScript: path.join("/repo", "bin/publish-image.mjs"),
  });
  expect(writePending).toHaveBeenCalledWith(config);
  expect(publish).toHaveBeenCalledWith(config);
  expect(writeResult).toHaveBeenCalledWith(config);
  expect(execute).toHaveBeenCalledWith("rm", ["-rf", "--", "/tmp/image-work"], { capture: true });
  await config.loggedRun("git", ["status"]);
  expect(execute).toHaveBeenCalledWith("git", ["status"], {
    stream: true,
    logFile: config.buildLog,
    silent: true,
    captureStream: false,
  });
  await config.loggedRun("git", ["status"], { capture: true });
  expect(execute).toHaveBeenCalledWith("git", ["status"], {
    capture: true,
    stream: true,
    logFile: config.buildLog,
    silent: true,
    captureStream: false,
  });
  await config.loggedInteractive("docker", ["build"]);
  expect(executeInteractive).toHaveBeenCalledWith("docker", ["build"], {
    logFile: config.buildLog,
    silent: true,
  });
  output.mockRestore();
});

test("skips the pending publication record when image publishing is disabled", async () => {
  settings.PUBLISH_IMAGE = "0";
  settings.IMAGE_ALIASES = "stable, latest, ,";
  const log = jest.fn();
  await buildPublishLocalImage({ log });
  expect(build.mock.calls[0][0].aliases).toEqual(["stable", "latest"]);
  expect(writePending).not.toHaveBeenCalled();
  expect(publish).toHaveBeenCalledTimes(1);
  expect(writeResult).toHaveBeenCalledTimes(1);
});

test("rejects missing required configuration", async () => {
  delete settings.IMAGE_RESULT;
  await expect(buildPublishLocalImage({ log: jest.fn() })).rejects.toThrow(
    "IMAGE_RESULT is required",
  );
  expect(build).not.toHaveBeenCalled();
});

test("cleans temporary output after smoke failures and ignores cleanup failures", async () => {
  smoke.mockRejectedValueOnce(new Error("smoke failed"));
  execute.mockRejectedValueOnce(new Error("cleanup failed"));
  await expect(buildPublishLocalImage({ log: jest.fn() })).rejects.toThrow("smoke failed");
  expect(execute).toHaveBeenCalledWith("rm", ["-rf", "--", "/tmp/image-work"], { capture: true });
  expect(publish).not.toHaveBeenCalled();
});
