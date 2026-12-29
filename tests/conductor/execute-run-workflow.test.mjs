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

test("finalizes the active publication generation before completion returns", async () => {
  const finalizePublication = jest.fn(async () => {});
  const input = {
    options: { dryRun: false, config: { stateFile: "state", skipPublication: false } },
    runContext: { runId: "run-1", previous: {} },
    resolvedInputs: { lanes: [], inputs: {}, baseImageReference: "base", baseDigest: "digest" },
    laneExecution: {
      runLane: jest.fn(),
      publicationQueue: jest.fn(async () => []),
      publicationErrors: [],
      stageCheckpoints: new Map(),
      laneContext: { publishedPackageRoot: "packages" },
    },
    runtime: { signal: new AbortController().signal, log: jest.fn(), notifyFailure: jest.fn() },
    services: {
      writeState: jest.fn(async () => ({ results: [], next: { runs: [{ results: [] }] } })),
      validatePublication: jest.fn(async () => false),
      complete: jest.fn(async ({ finalizePublication: finalize }) => {
        await finalize();
        return { successful: true, publicationReady: true };
      }),
      env: jest.fn(() => "/publication"),
      path: { join: (...parts) => parts.join("/") },
      readFile: jest.fn(async () => '{"generation":"generation-9"}'),
      finalizePublication,
      processEnv: { RELEASE_MANIFEST_SIGNING_KEY: "key" },
    },
  };
  await expect(executeRunWorkflow(input)).resolves.toMatchObject({
    completedSuccessfully: true,
    publicationReady: true,
  });
  expect(finalizePublication).toHaveBeenCalledWith({
    publicationRoot: "/publication",
    generation: "generation-9",
    processEnv: { RELEASE_MANIFEST_SIGNING_KEY: "key" },
    signal: input.runtime.signal,
  });
});

test("stops after state writing when the Lease is lost", async () => {
  const controller = new AbortController();
  const input = {
    options: { dryRun: false, config: { stateFile: "state", skipPublication: false } },
    runContext: { runId: "run-1", previous: {} },
    resolvedInputs: { lanes: [], inputs: {}, baseImageReference: jest.fn(), baseDigest: jest.fn() },
    laneExecution: {
      runLane: jest.fn(),
      publicationQueue: jest.fn(async () => {}),
      publicationErrors: [],
      stageCheckpoints: new Map(),
      laneContext: { publishedPackageRoot: "packages" },
    },
    runtime: { signal: controller.signal, log: jest.fn(), notifyFailure: jest.fn() },
    services: {
      writeState: jest.fn(async () => {
        controller.abort(new Error("lease lost"));
        return { results: [], next: {} };
      }),
      validatePublication: jest.fn(),
      complete: jest.fn(),
    },
  };

  await expect(executeRunWorkflow(input)).rejects.toThrow("lease lost");
  expect(input.services.validatePublication).not.toHaveBeenCalled();
  expect(input.services.complete).not.toHaveBeenCalled();
});

test("does not write state when the Lease is already lost", async () => {
  const signal = { aborted: true, reason: null };
  const writeState = jest.fn();

  await expect(
    executeRunWorkflow({
      options: { dryRun: false, config: { stateFile: "state", skipPublication: false } },
      runContext: { runId: "run-1", previous: {} },
      resolvedInputs: {
        lanes: [],
        inputs: {},
        baseImageReference: jest.fn(),
        baseDigest: jest.fn(),
      },
      laneExecution: {
        runLane: jest.fn(),
        publicationQueue: jest.fn(async () => {}),
        publicationErrors: [],
        stageCheckpoints: new Map(),
        laneContext: { publishedPackageRoot: "packages" },
      },
      runtime: { signal, log: jest.fn(), notifyFailure: jest.fn() },
      services: { writeState },
    }),
  ).rejects.toThrow("Conductor run was cancelled");
  expect(writeState).not.toHaveBeenCalled();
});

test("stops before completion when the Lease is lost during publication validation", async () => {
  const controller = new AbortController();
  const input = {
    options: { dryRun: false, config: { stateFile: "state", skipPublication: false } },
    runContext: { runId: "run-1", previous: {} },
    resolvedInputs: { lanes: [], inputs: {}, baseImageReference: jest.fn(), baseDigest: jest.fn() },
    laneExecution: {
      runLane: jest.fn(),
      publicationQueue: jest.fn(async () => {}),
      publicationErrors: [],
      stageCheckpoints: new Map(),
      laneContext: { publishedPackageRoot: "packages" },
    },
    runtime: { signal: controller.signal, log: jest.fn(), notifyFailure: jest.fn() },
    services: {
      writeState: jest.fn(async () => ({ results: [], next: {} })),
      validatePublication: jest.fn(async () => {
        controller.abort(new Error("lease lost"));
        return false;
      }),
      complete: jest.fn(),
    },
  };

  await expect(executeRunWorkflow(input)).rejects.toThrow("lease lost");
  expect(input.services.complete).not.toHaveBeenCalled();
});

test("does not return publication readiness after completion loses its Lease", async () => {
  const controller = new AbortController();
  const input = {
    options: { dryRun: false, config: { stateFile: "state", skipPublication: false } },
    runContext: { runId: "run-1", previous: {} },
    resolvedInputs: { lanes: [], inputs: {}, baseImageReference: jest.fn(), baseDigest: jest.fn() },
    laneExecution: {
      runLane: jest.fn(),
      publicationQueue: jest.fn(async () => {}),
      publicationErrors: [],
      stageCheckpoints: new Map(),
      laneContext: { publishedPackageRoot: "packages" },
    },
    runtime: { signal: controller.signal, log: jest.fn(), notifyFailure: jest.fn() },
    services: {
      writeState: jest.fn(async () => ({ results: [], next: {} })),
      validatePublication: jest.fn(async () => false),
      complete: jest.fn(async () => {
        controller.abort(new Error("lease lost"));
        return { successful: true, publicationReady: true };
      }),
    },
  };

  await expect(executeRunWorkflow(input)).rejects.toThrow("lease lost");
});
