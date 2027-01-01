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
    PACKAGE_ONLY: "1",
    PACKAGE_FORMAT: "rpm",
    PACKAGE_DISTRIBUTION: "epel10",
    PACKAGE_VERSION: "stable",
    SOURCE_REF: "unknown",
    SOURCE_COMMIT: "unknown",
    PROVENANCE_ROOT: "/candidate",
    PROVENANCE_URL: "/el10/x86_64/stable/provenance.json",
  });
  expect(input.environment).toEqual({ EXISTING: "value" });
  expect(input.readEnv).toHaveBeenCalledWith("RELEASE_VERSION", "stable");
});
