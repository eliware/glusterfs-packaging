import { expect, jest, test } from "@jest/globals";
import signPackageCandidateRepositories from "../../../src/publish/package-candidate/signing.mjs";

test("signs both package repositories with their required environments", async () => {
  const executeInteractive = jest.fn(async () => {});
  const diagnostic = jest.fn(async () => {});
  await signPackageCandidateRepositories({
    candidateRoot: "/candidate",
    rpmDir: "/candidate/rpm",
    debRoot: "/candidate/deb",
    hasRpm: true,
    hasDeb: true,
    signed: false,
    result: { version: "27.0.0" },
    root: "/repo",
    environment: { EXISTING: "value" },
    readEnv: () => "stable",
    executeInteractive,
    diagnostic,
  });
  expect(executeInteractive).toHaveBeenCalledTimes(2);
  expect(executeInteractive.mock.calls[1][2].env).toMatchObject({
    EXISTING: "value",
    RELEASE_VERSION: "27.0.0",
  });
});

test("skips signing when repositories are already signed", async () => {
  const executeInteractive = jest.fn();
  await signPackageCandidateRepositories({ signed: true, executeInteractive });
  expect(executeInteractive).not.toHaveBeenCalled();
});
