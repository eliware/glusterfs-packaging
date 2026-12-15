import { expect, jest, test } from "@jest/globals";
import publicationEnvironment from "../../../src/publish/package-candidate/environment.mjs";

const setup = (overrides = {}) => ({
  environment: { EXISTING: "value" },
  readEnv: jest.fn((_key, fallback) => fallback),
  mode: "stable",
  candidate: "candidate-1",
  candidateRoot: "/candidate",
  result: {},
  packageFormat: "rpm",
  validationFile: "/candidate/validation.json",
  hasRpm: true,
  hasDeb: false,
  debRoot: "/candidate/deb",
  ...overrides,
});

test("sets RPM defaults and preserves the supplied environment", () => {
  const input = setup();
  expect(publicationEnvironment(input)).toEqual({
    EXISTING: "value",
    RELEASE_VERSION: "stable",
    VALIDATION_FILE: "/candidate/validation.json",
    DEB_ROOT: "",
    PACKAGE_ONLY: "1",
    RPM_ONLY: "1",
    PACKAGE_FORMAT: "rpm",
    PACKAGE_DISTRIBUTION: "centos-stream",
    PACKAGE_SUITE: "",
    PACKAGE_VERSION: "stable",
    SOURCE_REF: "unknown",
    SOURCE_COMMIT: "unknown",
    PROVENANCE_ROOT: "/candidate",
    PROVENANCE_URL: "/el10/x86_64/stable/provenance.json",
  });
  expect(input.environment).toEqual({ EXISTING: "value" });
  expect(input.readEnv).toHaveBeenCalledWith("RELEASE_VERSION", "stable");
});

test("sets DEB preview values from the candidate result", () => {
  const input = setup({
    mode: "preview",
    packageFormat: "deb",
    hasRpm: false,
    hasDeb: true,
    result: {
      distribution: "debian",
      suite: "bookworm",
      version: "12",
      package_version: "12-1",
      source_ref: "v12",
      source_commit: "abc",
    },
  });
  expect(publicationEnvironment(input)).toMatchObject({
    RELEASE_VERSION: "12",
    DEB_ROOT: "/candidate/deb",
    RPM_ONLY: "0",
    PACKAGE_FORMAT: "deb",
    PACKAGE_DISTRIBUTION: "debian",
    PACKAGE_SUITE: "bookworm",
    PACKAGE_VERSION: "12-1",
    SOURCE_REF: "v12",
    SOURCE_COMMIT: "abc",
    PROVENANCE_URL: "/debian/bookworm/amd64/previews/candidate-1/provenance.json",
  });
  expect(input.readEnv).not.toHaveBeenCalled();
});
