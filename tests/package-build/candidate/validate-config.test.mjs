import { test, expect } from "@jest/globals";
import validateCandidateConfig from "../../../src/package-build/candidate/validate-config.mjs";

const settings = (overrides = {}) => ({
  format: "deb",
  candidateDir: "/candidate",
  workspaceDir: "/workspace",
  targetOs: "debian",
  suite: "bookworm",
  version: "1",
  packageVersion: "1-1",
  channel: "stable",
  sourceRef: "v1",
  sourceCommit: "abc",
  runId: "run-1",
  ...overrides,
});

test("accepts supported DEB and RPM settings", () => {
  expect(validateCandidateConfig(settings())).toBe("debian");
  expect(validateCandidateConfig(settings({ format: "rpm", suite: "", targetOs: "epel10" }))).toBe(
    "rhel",
  );
});

test("rejects invalid formats, missing fields, suites, cache families, and channels", () => {
  expect(() => validateCandidateConfig(settings({ format: "other" }))).toThrow("PACKAGE_FORMAT");
  expect(() => validateCandidateConfig(settings({ sourceCommit: "" }))).toThrow("SOURCE_COMMIT");
  expect(() => validateCandidateConfig(settings({ suite: "" }))).toThrow("DEB_SUITE");
  expect(() => validateCandidateConfig(settings({ targetOs: "other" }))).toThrow(
    "unsupported cache family",
  );
  expect(() => validateCandidateConfig(settings({ channel: "other" }))).toThrow(
    "unsupported channel",
  );
});
