import { test, expect, jest } from "@jest/globals";
import completeLanePackage from "../../../../src/conductor/complete/lane/package.mjs";

const setup = (overrides = {}) => ({
  lane: { id: "lane1", format: "rpm", version: "1", packageVersion: "1-1", sourceCommit: "abc" },
  checkpoint: {},
  packageCheckpoint: null,
  result: { validation: { status: "passed" }, request_id: "1234567890124", attempt: 2 },
  smoke: { status: "passed" },
  candidate: "/candidate",
  validationFile: "/candidate/validation.json",
  smoke2: [],
  workspaceRoot: "/work",
  runId: "run1",
  runPackageSmoke2: jest.fn(async ({ onResult }) => {
    await onResult({ status: "passed" }, [{ status: "passed" }]);
    return [{ status: "passed" }];
  }),
  packageSmoke2Complete: () => false,
  saveStageCheckpoint: jest.fn(async () => {}),
  baseImageReference: () => "base",
  baseDigest: () => "sha256:base",
  mergePackageValidation: (value) => value,
  dryRun: false,
  skipPublication: false,
  localStatus: {},
  withLocalStageLock: async (_key, task) => task(),
  log: jest.fn(),
  repoRoot: "/repo",
  logPlannedImages: jest.fn(),
  imageInputsMatch: jest.fn(),
  mkdir: jest.fn(async () => {}),
  writeFile: jest.fn(async () => {}),
  writeProvenance: jest.fn(async () => {}),
  packageRepositoryUrl: () => "/repo/stable/",
  run: async () => ({ stdout: "abc123 metadata\n" }),
  ...overrides,
});

test("completes smoke tests and saves candidate checkpoints", async () => {
  const input = setup();
  const output = await completeLanePackage(input);
  expect(input.runPackageSmoke2).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: "1234567890124", attempt: 2 }),
  );
  expect(output.packageRecord).not.toHaveProperty("rpm_metadata_sha256");
  expect(input.writeProvenance).toHaveBeenCalled();
  expect(input.saveStageCheckpoint).toHaveBeenCalledTimes(2);
});

test("reuses a published package without creating a new package record", async () => {
  const input = setup({
    packageCheckpoint: { published_root: "/published" },
    candidate: undefined,
    validationFile: undefined,
    skipPublication: true,
    runPackageSmoke2: jest.fn(async ({ onResult }) => {
      await onResult({ status: "passed" }, []);
      return [];
    }),
  });
  const output = await completeLanePackage(input);
  expect(output.packageRecord).toBeUndefined();
  expect(input.runPackageSmoke2).toHaveBeenCalled();
  expect(input.writeProvenance).not.toHaveBeenCalled();
});

test("supports a dry run with complete smoke records", async () => {
  const input = setup({
    dryRun: true,
    smoke2: [{ status: "passed" }],
    packageSmoke2Complete: () => true,
  });
  await completeLanePackage(input);
  expect(input.logPlannedImages).not.toHaveBeenCalled();
  expect(input.writeFile).not.toHaveBeenCalled();
});

test("keeps candidate records without publication and supports DEB builds", async () => {
  const input = setup({
    lane: { id: "lane1", format: "deb", version: "1", packageVersion: "1-1", sourceCommit: "abc" },
    skipPublication: true,
    result: {},
  });
  const output = await completeLanePackage(input);
  expect(output.packageRecord.status).toBe("candidate");
  expect(output.packageRecord).not.toHaveProperty("rpm_metadata_sha256");
  expect(input.writeProvenance).not.toHaveBeenCalled();
});

test("preserves the original smoke records during recovery", async () => {
  const input = setup({
    result: { build: { provider: "kubernetes" } },
    checkpoint: { package_candidate: { status: "smoke2-passed" } },
    smoke2: [{}],
    packageSmoke2Complete: () => true,
  });
  await completeLanePackage(input);
  expect(input.writeFile).not.toHaveBeenCalled();
  expect(input.saveStageCheckpoint).not.toHaveBeenCalled();
  expect(input.writeProvenance).not.toHaveBeenCalled();
});
