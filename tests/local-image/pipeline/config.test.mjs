import { expect, jest, test } from "@jest/globals";
import createImagePipelineConfig from "../../../src/local-image/pipeline/config.mjs";
import required from "../../../src/local-image/config.mjs";

test("constructs image configuration and routes commands to the build log", async () => {
  const values = {
    IMAGE_RESULT: "/work/result.json",
    IMAGE: "example:tag",
    PACKAGE_FORMAT: "deb",
    DISTRIBUTION: "ubuntu",
    DOCKERFILE: "containers/image",
    BASE_IMAGE: "ubuntu:24.04",
    BASE_IMAGE_DIGEST: "sha256:base",
    VERSION: "11.2",
    PACKAGING_COMMIT: "packaging",
    SOURCE_REF: "devel",
    SOURCE_COMMIT: "source",
    PACKAGE_CANDIDATE: "candidate",
    PACKAGE_PROVENANCE: "provenance",
    PACKAGE_REPOSITORY_ROOT: "/repo",
    PACKAGE_SIGNING_KEY_ROOT: "/keys",
    CONDUCTOR_RUN_ID: "run",
    IMAGE_ALIASES: "latest, stable",
  };
  const execute = jest.fn();
  const executeInteractive = jest.fn();
  const config = createImagePipelineConfig({
    readEnv: (name, fallback = "") => values[name] ?? fallback,
    requireValue: required,
    root: "/project",
    execute,
    executeInteractive,
    log: jest.fn(),
  });
  expect(config.aliases).toEqual(["latest", "stable"]);
  config.loggedRun("docker", ["build"]);
  config.loggedInteractive("node", ["publish"]);
  expect(execute).toHaveBeenCalledWith(
    "docker",
    ["build"],
    expect.objectContaining({
      stream: true,
      logFile: config.buildLog,
      silent: true,
      captureStream: false,
    }),
  );
  expect(executeInteractive).toHaveBeenCalledWith(
    "node",
    ["publish"],
    expect.objectContaining({
      logFile: config.buildLog,
      silent: true,
    }),
  );
});
