import { test, expect, jest } from "@jest/globals";
import executeRunWorkflow from "../../src/conductor/execute-run-workflow.mjs";

test("runs state, publication checks, catalog actions, and completion in order", async () => {
  const calls = [];
  const results = ["result"];
  const laneExecution = {
    runLane: jest.fn(),
    publicationQueue: jest.fn(async () => calls.push("queue")),
    publicationErrors: [],
    stageCheckpoints: new Map(),
    laneContext: { publishedPackageRoot: "packages" },
  };
  const services = {
    writeState: jest.fn(async () => {
      calls.push("state");
      return { results, next: "next" };
    }),
    validatePublication: jest.fn(
      async ({ rebuildCatalog, reconcileCatalog, validateFinalPublication }) => {
        calls.push("publication");
        await rebuildCatalog();
        await reconcileCatalog();
        await validateFinalPublication();
        return true;
      },
    ),
    complete: jest.fn(async (input) => {
      calls.push("complete");
      expect(input.publicationValidationFailed).toBe(true);
      return { successful: true, publicationReady: false };
    }),
    env: jest.fn(() => "/publish"),
    runInteractive: jest.fn(async () => calls.push("rebuild")),
    path: { join: (...parts) => parts.join("/") },
    repoRoot: "/repo",
    processEnv: {},
    log: jest.fn((message) => calls.push(message)),
    reconcileCatalog: jest.fn(async () => calls.push("reconcile")),
    metadataVersion: "1",
    readFile: jest.fn(),
    atomicWrite: jest.fn(),
    validatePublishedArtifacts: jest.fn(async ({ results: finalResults }) =>
      calls.push(`validate:${finalResults[0]}`),
    ),
    hasRequiredImageFailure: jest.fn(),
    generateReleaseReport: jest.fn(),
    exists: jest.fn(),
    notifyConductor: jest.fn(),
  };
  const options = {
    dryRun: false,
    config: { stateFile: "state", skipPublication: false },
  };
  const runContext = { runId: "run-1", previous: {} };
  const resolvedInputs = {
    lanes: ["lane"],
    inputs: { source: "commit" },
    baseImageReference: jest.fn(),
    baseDigest: jest.fn(),
  };
  const runtime = {
    log: jest.fn((message) => calls.push(message)),
    notifyFailure: jest.fn(),
    NoOpRun: class NoOpRun {},
  };

  await expect(
    executeRunWorkflow({ options, runContext, resolvedInputs, laneExecution, runtime, services }),
  ).resolves.toEqual({ completedSuccessfully: true, publicationReady: false, results });
  expect(calls).toEqual([
    "queue",
    "state",
    "publication",
    "rebuild",
    "catalog rebuilt from publication records",
    "reconcile",
    "validate:result",
    "complete",
  ]);
  expect(services.writeState).toHaveBeenCalledWith(
    expect.objectContaining({ lanes: ["lane"], stateFile: "state", dryRun: false }),
  );
  expect(services.complete).toHaveBeenCalledWith(
    expect.objectContaining({ results, next: "next", publicationValidationFailed: true }),
  );
});
