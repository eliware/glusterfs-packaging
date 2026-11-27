import { test, expect, jest } from "@jest/globals";
import runLanePackage from "../../../../src/conductor/run/lane/package.mjs";

test("runs package preparation, smoke, and publication stages", async () => {
  const prepared = {
    checkpoint: { start: true },
    packageCheckpoint: null,
    result: {},
    smoke: {},
    candidate: "/candidate",
    validationFile: "/candidate/validation.json",
    smoke2: [],
  };
  const complete = {
    checkpoint: { completed: true },
    packageRecord: { candidate_id: "p1" },
    smoke: { passed: true },
  };
  const prepareLanePackage = jest.fn(async () => prepared);
  const completeLanePackage = jest.fn(async () => complete);
  const publishLanePackage = jest.fn(async () => ({ published: true }));
  const context = {
    prepareLanePackage,
    completeLanePackage,
    publishLanePackage,
    previous: { checkpoints: {} },
    stageCheckpoints: new Map(),
    dryRun: false,
    skipPublication: false,
    runId: "r1",
    workspaceRoot: "/work",
    dispatch: jest.fn(),
    log: jest.fn(),
    exists: jest.fn(),
    tempDir: jest.fn(),
    writeFile: jest.fn(),
    attachPublishedPackageCheckpoint: jest.fn(),
    runPackageSmoke2: jest.fn(),
    packageSmoke2Complete: jest.fn(),
    saveStageCheckpoint: jest.fn(),
    baseImageReference: jest.fn(),
    baseDigest: jest.fn(),
    mergePackageValidation: jest.fn(),
    localStatus: jest.fn(),
    withLocalStageLock: jest.fn(),
    repoRoot: "/repo",
    logPlannedImages: jest.fn(),
    imageInputsMatch: jest.fn(),
    mkdir: jest.fn(),
    writeProvenance: jest.fn(),
    packageRepositoryUrl: jest.fn(),
    run: jest.fn(),
    enqueuePublication: jest.fn(),
    runInteractive: jest.fn(),
    appendFile: jest.fn(),
    notifyConductor: jest.fn(),
  };
  await expect(runLanePackage({ id: "lane1" }, context)).resolves.toMatchObject({
    checkpoint: { published: true },
    packageRecord: complete.packageRecord,
  });
  expect(prepareLanePackage).toHaveBeenCalledWith(
    expect.objectContaining({ previousCheckpoint: {} }),
  );
  expect(completeLanePackage).toHaveBeenCalledWith(
    expect.objectContaining({ candidate: "/candidate", result: {} }),
  );
  expect(publishLanePackage).toHaveBeenCalledWith(
    expect.objectContaining({ packageRecord: complete.packageRecord, candidate: "/candidate" }),
  );
});
