import { expect, test } from "@jest/globals";
import validatePackageWorkflow from "../../../src/conductor/workflow/validation.mjs";

const environment = {
  WORKFLOW_SOURCE_ROOT: "/source",
  WORKFLOW_OUTPUT_DIR: "/output",
  GITHUB_SHA: "a".repeat(40),
  CONDUCTOR_REVISION: "c".repeat(40),
  REQUEST_ID: "12345678-1234-4234-8234-123456789abc",
  GITHUB_RUN_ID: "42",
  GITHUB_RUN_ATTEMPT: "2",
  BUILDER_IMAGE: `ghcr.io/eliware/glusterfs-el10-package-builder@sha256:${"d".repeat(64)}`,
  PACKAGE_FORMAT: "rpm",
  TARGET_OS: "el10",
  SOURCE_COMMIT: "b".repeat(40),
  LANE: "rpm-stable",
};

test("returns validated workflow identities and paths", () => {
  expect(validatePackageWorkflow(environment)).toMatchObject({
    sourceRoot: "/source",
    outputRoot: "/output",
    attempt: 2,
    lane: "rpm-stable",
    upstreamCommit: "b".repeat(40),
  });
});

test("rejects an unapproved builder image", () => {
  expect(() => validatePackageWorkflow({ ...environment, BUILDER_IMAGE: "invalid" })).toThrow(
    "approved builder image",
  );
});
