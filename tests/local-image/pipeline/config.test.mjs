import { expect, jest, test } from "@jest/globals";
import createImagePipelineConfig from "../../../src/local-image/pipeline/config.mjs";
import required from "../../../src/local-image/config.mjs";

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

test("assembles image settings and logged command adapters", () => {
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
  expect(config).toMatchObject({
    image: "example:tag",
    aliases: ["latest", "stable"],
    publishImage: true,
    publishScript: "/project/bin/publish-image.mjs",
  });
  expect(config.loggedRun).toEqual(expect.any(Function));
  expect(config.loggedInteractive).toEqual(expect.any(Function));
});
