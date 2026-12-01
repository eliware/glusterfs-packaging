import { expect, test } from "@jest/globals";
import createDebPackageBuildResult from "../../src/package-build/result.mjs";

test("builds the DEB build result record", () => {
  const validation = { status: "passed" };
  expect(
    createDebPackageBuildResult({
      channel: "stable",
      distribution: "debian",
      suite: "bookworm",
      sourceRef: "v15.2.0",
      sourceCommit: "abcdef",
      version: "15.2.0",
      packageVersion: "15.2.0-1",
      candidateDir: "/candidate",
      buildLog: "/build.log",
      validation,
    }),
  ).toEqual({
    package_format: "deb",
    channel: "stable",
    distribution: "debian",
    suite: "bookworm",
    source_ref: "v15.2.0",
    source_commit: "abcdef",
    version: "15.2.0",
    package_version: "15.2.0-1",
    candidate_dir: "/candidate",
    build_log: "/build.log",
    smoke_stage: "smoke-1",
    validation,
  });
});
