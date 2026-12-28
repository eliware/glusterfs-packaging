import { test, expect, jest } from "@jest/globals";
import runConductorLane from "../../../src/conductor/run/lane.mjs";

const setup = (dryRun = true) => {
  const finish = jest.fn(async (result) => result);
  const runLanePackage = jest.fn(async () => ({
    checkpoint: {},
    candidate: "/candidate",
    result: { request_id: "1234567890124", run_attempt: 2 },
    smoke: {},
    validationTemp: null,
    packageCheckpoint: null,
    packageRecord: null,
  }));
  return {
    runLanePackage,
    previous: { checkpoints: {} },
    stageCheckpoints: new Map(),
    force: false,
    noRebuild: false,
    workspaceRoot: "/work",
    runId: "r1",
    publishedPackage: jest.fn(),
    exists: jest.fn(),
    tempDir: jest.fn(),
    writeFile: jest.fn(),
    log: jest.fn(),
    attachPublishedPackageCheckpoint: jest.fn(),
    dispatch: jest.fn(),
    dryRun,
    assertValidationRecord: jest.fn(),
    runPackageSmoke2: jest.fn(),
    packageSmoke2Complete: jest.fn(),
    saveStageCheckpoint: jest.fn(),
    baseImageReference: jest.fn(),
    baseDigest: jest.fn(),
    mergePackageValidation: jest.fn(),
    skipPublication: false,
    localStatus: jest.fn(),
    withLocalStageLock: jest.fn(),
    repoRoot: "/repo",
    logPlannedImages: jest.fn(),
    imageInputsMatch: jest.fn(),
    run: jest.fn(),
    packageRepositoryUrl: jest.fn(),
    mkdir: jest.fn(),
    enqueuePublication: jest.fn(),
    runInteractive: jest.fn(),
    appendFile: jest.fn(),
    notifyConductor: jest.fn(),
    packageCandidateForPublication: jest.fn(),
    publishedRepositoryPath: jest.fn(),
    prepareLaneImagePublication: jest.fn(),
    selectLaneImageJobs: jest.fn(),
    imageTargetsForLane: jest.fn(),
    baseImages: {},
    baseImageDigests: {},
    createLaneImageRecorder: jest.fn(),
    createImageWorkflowFields: jest.fn(),
    runLocalImageBuild: jest.fn(),
    completeLaneImage: jest.fn(),
    recordLaneImageResults: jest.fn(),
    readFile: jest.fn(),
    markPublicationVerified: jest.fn(),
    writeImageProvenance: jest.fn(),
    writeImageFailureProvenance: jest.fn(),
    rm: jest.fn(),
    prepareLanePackage: jest.fn(async () => ({
      checkpoint: {},
      result: {},
      smoke: {},
      smoke2: [],
    })),
    completeLanePackage: jest.fn(async () => ({
      checkpoint: {},
      result: {},
      smoke: {},
      smoke2: [],
      packageRecord: null,
    })),
    publishLanePackage: jest.fn(async () => ({})),
    runLaneImages: jest.fn(async () => ({
      checkpoint: {},
      images: [],
      imageFailures: [],
      imagesChanged: false,
    })),
    finishLaneResult: finish,
    env: jest.fn(),
  };
};

test("runs package stages and finishes a dry-run lane", async () => {
  const context = setup(true);
  const result = await runConductorLane({ id: "lane1" }, context);
  expect(result).toHaveProperty("lane.id", "lane1");
  expect(context.runLanePackage).toHaveBeenCalled();
  expect(context.runLaneImages).not.toHaveBeenCalled();
});

test("runs image stages when publication is enabled", async () => {
  const context = setup(false);
  await runConductorLane({ id: "lane1" }, context);
  expect(context.runLaneImages).toHaveBeenCalledWith(
    expect.objectContaining({
      smokeIdentity: { requestId: "1234567890124", attempt: 2 },
    }),
  );
});

test("uses the direct build attempt for image smoke identity", async () => {
  const context = setup(false);
  context.runLanePackage.mockResolvedValueOnce({
    checkpoint: {},
    candidate: "/candidate",
    result: { request_id: "1234567890124", attempt: 4 },
    smoke: {},
  });
  await runConductorLane({ id: "lane1" }, context);
  expect(context.runLaneImages).toHaveBeenCalledWith(
    expect.objectContaining({
      smokeIdentity: { requestId: "1234567890124", attempt: 4 },
    }),
  );
});
