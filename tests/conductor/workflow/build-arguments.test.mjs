import { test, expect } from "@jest/globals";
import createPackageBuildArguments from "../../../src/conductor/workflow/build-arguments.mjs";

const environment = {
  PACKAGE_FORMAT: "rpm",
  CHANNEL: "stable",
  SOURCE_REF: "v11.2",
  SOURCE_COMMIT: "b".repeat(40),
  GLUSTER_VERSION: "11.2",
  PACKAGE_VERSION: "11.2-1",
  TARGET_OS: "el10",
  DEB_SUITE: "none",
};

test("passes immutable lane inputs to Buildx", () => {
  expect(
    createPackageBuildArguments({
      environment,
      output: "/runner/candidate",
      builderName: "worker-1",
      builderImage: "ghcr.io/eliware/builder@sha256:abc",
      sourceRoot: "/runner/source",
    }),
  ).toEqual(
    expect.arrayContaining([
      "--builder",
      "worker-1",
      "--file",
      "/runner/source/containers/workflow-package-build.Dockerfile",
      "PACKAGE_FORMAT=rpm",
      "SOURCE_COMMIT=" + environment.SOURCE_COMMIT,
      "DEB_SUITE=none",
      "--output",
      "type=local,dest=/runner/candidate",
      "/runner/source",
    ]),
  );
});

test("requires every build input and supplies a suite fallback", () => {
  expect(() =>
    createPackageBuildArguments({
      environment: { ...environment, SOURCE_REF: "" },
      output: "/out",
      builderName: "worker-1",
      builderImage: "builder",
      sourceRoot: "/source",
    }),
  ).toThrow("SOURCE_REF is required");
  const args = createPackageBuildArguments({
    environment: { ...environment, DEB_SUITE: "" },
    output: "/out",
    builderName: "worker-1",
    builderImage: "builder",
    sourceRoot: "/source",
  });
  expect(args).toContain("DEB_SUITE=none");
});
