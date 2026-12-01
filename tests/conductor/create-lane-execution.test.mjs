import { test, expect, jest } from "@jest/globals";
import createLaneExecution from "../../src/conductor/create-lane-execution.mjs";

test("builds lane services and invokes package, dispatch, and lane stages", async () => {
  const stageCheckpoints = new Map();
  const saveStageCheckpoint = jest.fn();
  const publicationErrors = [];
  const publishedPackage = jest.fn(async () => "package");
  const dispatchLaneWorkflow = jest.fn(async () => "dispatched");
  const runConductorLane = jest.fn(async () => "lane result");
  const writeImageProvenance = jest.fn();
  const writeImageFailureProvenance = jest.fn();
  const services = {
    createStageCheckpoints: jest.fn(() => ({ stageCheckpoints, saveStageCheckpoint })),
    createPublicationQueue: jest.fn(() => ({
      waitForPublications: async () => "queued",
      errors: publicationErrors,
    })),
    createPackagePaths: jest.fn(() => ({
      publishedPackageRoot: "packages",
      publishedRepositoryPath: "repository",
      packageRepositoryUrl: "url",
    })),
    findPublishedPackage: publishedPackage,
    createLaneProvenanceWriters: jest.fn(() => ({
      writeProvenance: jest.fn(),
      writeImageProvenance,
      writeImageFailureProvenance,
    })),
    dispatchLaneWorkflow,
    runConductorLane,
    env: jest.fn(),
    exists: jest.fn(),
    readFile: jest.fn(),
    readdir: jest.fn(),
    repoRoot: "/repo",
    run: jest.fn(),
    writeFile: jest.fn(),
    mkdir: jest.fn(),
    runInteractive: jest.fn(),
    rm: jest.fn(),
    atomicWrite: jest.fn(),
  };
  const options = {
    dryRun: true,
    force: true,
    config: { stateFile: "state", skipPublication: true },
  };
  const runContext = {
    runId: "run-1",
    previous: {},
    readJson: jest.fn(),
    statusDirectory: "status",
  };
  const resolvedInputs = {
    packageInputsMatch: true,
    baseImages: [],
    baseImageDigests: [],
    baseImageReference: "base",
    baseDigest: "digest",
  };
  const runtime = { log: jest.fn(), notifyFailure: jest.fn() };
  const execution = createLaneExecution({
    options,
    runContext,
    resolvedInputs,
    runtime,
    dependencies: services,
  });

  await expect(execution.laneContext.publishedPackage("lane", {})).resolves.toBe("package");
  await expect(execution.laneContext.dispatch("workflow", "artifact", {})).resolves.toBe(
    "dispatched",
  );
  await expect(execution.runLane("lane")).resolves.toBe("lane result");
  await expect(execution.publicationQueue()).resolves.toBe("queued");
  expect(execution).toMatchObject({ stageCheckpoints, publicationErrors });
  expect(execution.laneContext).toMatchObject({
    ...options.config,
    ...runContext,
    ...resolvedInputs,
    dryRun: true,
    force: true,
    publishedPackageRoot: "packages",
    packageRepositoryUrl: "url",
  });
  expect(services.createStageCheckpoints).toHaveBeenCalledWith({
    stateFile: "state",
    previous: runContext.previous,
    readJson: runContext.readJson,
    atomicWrite: services.atomicWrite,
  });
  expect(dispatchLaneWorkflow).toHaveBeenCalledWith(
    expect.objectContaining({ statusDirectory: "status" }),
  );
  expect(runConductorLane).toHaveBeenCalledWith("lane", execution.laneContext);
  expect(execution.laneContext.writeImageProvenance).toBe(writeImageProvenance);
  expect(execution.laneContext.writeImageFailureProvenance).toBe(writeImageFailureProvenance);
});
