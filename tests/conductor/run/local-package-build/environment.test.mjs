import { expect, test } from "@jest/globals";
import createPackageBuildEnvironment from "../../../../src/conductor/run/local-package-build/environment.mjs";

test("sets the DEB build environment", () => {
  const result = createPackageBuildEnvironment({
    lane: {
      format: "deb",
      distribution: "debian",
      suite: "bookworm",
      sourceRef: "v1",
      sourceCommit: "abc",
      version: "1",
      packageVersion: "1-1",
    },
    fields: {
      channel: "stable",
      candidate_id: "candidate",
      candidate_dir: "/candidate",
      workspace_dir: "/workspace",
      conductor_run_id: "run",
    },
  });
  expect(result).toMatchObject({
    PACKAGE_FORMAT: "deb",
    CHANNEL: "stable",
    SOURCE_REF: "v1",
    SOURCE_COMMIT: "abc",
    GLUSTER_VERSION: "1",
    PACKAGE_VERSION: "1-1",
    CANDIDATE_ID: "candidate",
    CANDIDATE_DIR: "/candidate",
    WORKSPACE_DIR: "/workspace",
    CONDUCTOR_RUN_ID: "run",
    TARGET_OS: "debian",
    DEB_SUITE: "bookworm",
  });
});

test("uses an empty suite for RPM builds", () => {
  const result = createPackageBuildEnvironment({
    lane: { format: "rpm", distribution: "epel10" },
    fields: { channel: "preview" },
  });
  expect(result).toMatchObject({ PACKAGE_FORMAT: "rpm", TARGET_OS: "epel10", DEB_SUITE: "" });
});
