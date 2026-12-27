import { expect, test } from "@jest/globals";
import readImagePipelineSettings from "../../../src/local-image/pipeline/settings.mjs";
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
  IMAGE_ALIASES: "latest, , stable",
};

test("reads required settings and supplies optional defaults", () => {
  const settings = readImagePipelineSettings({
    readEnv: (name, fallback = "") => values[name] ?? fallback,
    requireValue: required,
    root: "/project",
  });
  expect(settings).toMatchObject({
    image: "example:tag",
    buildLog: "/work/image-build.log",
    runtime: "docker",
    aliases: ["latest", "stable"],
    publishImage: true,
    publicationStateFile: "/work/result.json.pending",
    publishScript: "/project/bin/publish-image.mjs",
  });
});

test("uses explicit optional settings and a disabled publication flag", () => {
  const settings = readImagePipelineSettings({
    readEnv: (name, fallback = "") =>
      ({ IMAGE_RESULT: "/result.json", IMAGE_BUILD_LOG: "/custom/build.log", PUBLISH_IMAGE: "0" })[
        name
      ] ?? fallback,
    requireValue: (key, value) => value || key,
    root: "/project",
  });
  expect(settings.buildLog).toBe("/custom/build.log");
  expect(settings.publishImage).toBe(false);
});
