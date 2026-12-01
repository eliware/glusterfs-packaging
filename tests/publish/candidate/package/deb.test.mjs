import { expect, jest, test } from "@jest/globals";
import publishDebCandidates from "../../../../src/publish/candidate/package/deb.mjs";

const setup = (overrides = {}) => ({
  candidate: "candidate-1",
  copyOptional: jest.fn(async () => {}),
  copyProvenance: jest.fn(async () => {}),
  copyRelease: jest.fn(async (_source, relative) => `/generation/${relative}`),
  debRoot: "/debs",
  exists: jest.fn(async () => true),
  mode: "stable",
  readdir: jest.fn(async (directory) =>
    directory === "/debs" ? ["debian"] : directory.endsWith("debian") ? ["bookworm"] : ["amd64"],
  ),
  releaseTarget: (value) => `/publish/${value}`,
  switchTarget: jest.fn(async () => {}),
  validationFile: "/validation.json",
  version: "1.2",
  ...overrides,
});

test("publishes stable Debian package candidates and aliases", async () => {
  const input = setup();
  await publishDebCandidates(input);
  expect(input.copyRelease).toHaveBeenCalledWith(
    "/debs/debian/bookworm/amd64/1.2",
    "debian/bookworm/amd64/1.2",
  );
  expect(input.switchTarget).toHaveBeenCalledTimes(2);
});

test("publishes Debian preview candidates without a stable alias", async () => {
  const input = setup({ mode: "preview" });
  await publishDebCandidates(input);
  expect(input.copyRelease).toHaveBeenCalledWith(
    "/debs/debian/bookworm/amd64/1.2",
    "debian/bookworm/amd64/previews/candidate-1",
  );
  expect(input.switchTarget).toHaveBeenCalledTimes(1);
});

test("skips missing roots, distributions, and package payloads", async () => {
  const missingRoot = setup({ exists: jest.fn(async () => false) });
  await publishDebCandidates(missingRoot);
  expect(missingRoot.readdir).not.toHaveBeenCalled();

  const missingDistribution = setup({ exists: jest.fn(async (value) => value === "/debs") });
  await publishDebCandidates(missingDistribution);
  expect(missingDistribution.copyRelease).not.toHaveBeenCalled();

  const missingPayload = setup({
    exists: jest.fn(async (value) => value !== "/debs/debian/bookworm/amd64/1.2"),
  });
  await publishDebCandidates(missingPayload);
  expect(missingPayload.copyRelease).not.toHaveBeenCalled();
});
