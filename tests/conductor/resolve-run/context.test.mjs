import { test, expect, jest } from "@jest/globals";
import resolveRunContext from "../../../src/conductor/resolve-run/context.mjs";

test("starts the run and resolves its selected inputs", async () => {
  const runContext = { runId: "run-1", previous: {} };
  const resolvedInputs = { lanes: ["lane"] };
  const startConductorRun = jest.fn(async (inputs) => {
    expect(inputs.stateRoot).toBe("state");
    expect(inputs.dryRun).toBe(true);
    return runContext;
  });
  const resolveConductorRunInputs = jest.fn(async (inputs) => {
    expect(inputs.force).toBe(true);
    expect(inputs.retryUpstream).toBeDefined();
    return resolvedInputs;
  });
  const options = {
    dryRun: true,
    force: true,
    config: { stateRoot: "state", stateFile: "state.json" },
  };
  const runtime = { log: jest.fn(), retryUpstream: jest.fn() };
  const dependencies = {
    crypto: { randomUUID: jest.fn(() => "uuid") },
    startConductorRun,
    resolveConductorRunInputs,
    env: jest.fn(),
    run: jest.fn(),
    mkdir: jest.fn(),
    readFile: jest.fn(),
    readMetadata: jest.fn(),
    metadataVersion: "1",
    assertMetadataVersion: jest.fn(),
    createConductorStatus: jest.fn(),
    compactTimestamp: jest.fn(),
    checkGitHubRateLimit: jest.fn(),
    checkDockerHubPreflight: jest.fn(),
    resolveBaseImageDigests: jest.fn(),
    dockerAuthFile: jest.fn(),
    isDockerHubReference: jest.fn(),
    assertFloatingBaseImageReferences: jest.fn(),
    defaultBaseImages: [],
    dateStamp: jest.fn(),
    buildLanes: jest.fn(),
    packageCheckpointInputsMatch: jest.fn(),
    isImageCheckpointValid: jest.fn(),
  };
  await expect(resolveRunContext({ options, runtime, dependencies })).resolves.toEqual({
    runContext,
    resolvedInputs,
  });
  expect(startConductorRun).toHaveBeenCalledTimes(1);
  expect(resolveConductorRunInputs).toHaveBeenCalledTimes(1);
});
