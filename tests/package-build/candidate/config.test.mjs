import { expect, jest, test } from "@jest/globals";
const values = {
  PACKAGE_FORMAT: "deb",
  CANDIDATE_DIR: "/candidate",
  WORKSPACE_DIR: "/workspace",
  TARGET_OS: "ubuntu",
  DEB_SUITE: "noble",
  GLUSTER_VERSION: "1",
  PACKAGE_VERSION: "1",
  CHANNEL: "rolling",
  SOURCE_REF: "devel",
  SOURCE_COMMIT: "abc",
  CONDUCTOR_RUN_ID: "run",
};
jest.unstable_mockModule("../../../src/lib/env.mjs", () => ({
  default: (key, fallback) => values[key] ?? fallback,
}));
const { default: createCandidateConfig } =
  await import("../../../src/package-build/candidate/config.mjs");

test("selects Ubuntu builder and rejects missing inputs", () => {
  expect(createCandidateConfig().builderImage).toContain("ubuntu-noble");
  delete values.SOURCE_COMMIT;
  expect(() => createCandidateConfig()).toThrow("SOURCE_COMMIT is required");
  values.SOURCE_COMMIT = "abc";
});

test("validates format, suite, cache family, and channel", () => {
  values.PACKAGE_FORMAT = "other";
  expect(() => createCandidateConfig()).toThrow("PACKAGE_FORMAT");
  values.PACKAGE_FORMAT = "deb";
  values.DEB_SUITE = "";
  expect(() => createCandidateConfig()).toThrow("DEB_SUITE");
  values.DEB_SUITE = "bookworm";
  values.TARGET_OS = "other";
  expect(() => createCandidateConfig()).toThrow("unsupported cache family");
  values.TARGET_OS = "debian";
  values.CHANNEL = "other";
  expect(() => createCandidateConfig()).toThrow("unsupported channel");
  values.CHANNEL = "stable";
  expect(createCandidateConfig().builderImage).toContain("debian");
  values.PACKAGE_FORMAT = "rpm";
  expect(createCandidateConfig().builderImage).toContain("el10");
});
