import { test, expect } from "@jest/globals";
import createPackageBuildResult from "../../../src/conductor/workflow/result.mjs";

test("creates the pending package build result document", () => {
  expect(
    createPackageBuildResult({
      environment: {
        PACKAGE_FORMAT: "deb",
        CHANNEL: "stable",
        TARGET_OS: "debian",
        DEB_SUITE: "bookworm",
        SOURCE_REF: "v11.2",
        GLUSTER_VERSION: "11.2",
        PACKAGE_VERSION: "11.2-1",
      },
      builderImage: "builder@sha256:digest",
      sourceCommit: "b".repeat(40),
    }),
  ).toEqual({
    package_format: "deb",
    channel: "stable",
    distribution: "debian",
    suite: "bookworm",
    source_ref: "v11.2",
    source_commit: "b".repeat(40),
    version: "11.2",
    package_version: "11.2-1",
    builder_image: "builder@sha256:digest",
    build_log: "build.log",
    smoke_stage: "pending",
  });
});

test("uses an empty suite when a Debian suite is not configured", () => {
  expect(
    createPackageBuildResult({ environment: {}, builderImage: "builder", sourceCommit: "commit" })
      .suite,
  ).toBe("");
});
