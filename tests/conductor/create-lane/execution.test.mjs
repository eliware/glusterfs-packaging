import { test, expect, jest } from "@jest/globals";
import createLaneExecution from "../../../src/conductor/create-lane/execution.mjs";

test("builds lane services and invokes local package and lane stages", async () => {
  const stageCheckpoints = new Map();
  const saveStageCheckpoint = jest.fn();
  const publicationErrors = [];
  const publishedPackage = jest.fn(async () => "package");
  const runConductorLane = jest.fn(async () => "lane result");
  const writeImageProvenance = jest.fn();
  const writeImageFailureProvenance = jest.fn();
  const actionsClient = { token: "test" };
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
    runConductorLane,
    env: jest.fn((name, fallback) => fallback),
    exists: jest.fn(),
    readFile: jest.fn(async () => "service-token"),
    readdir: jest.fn(),
    repoRoot: "/repo",
    run: jest.fn(),
    writeFile: jest.fn(),
    mkdir: jest.fn(),
    runInteractive: jest.fn(),
    rm: jest.fn(),
    atomicWrite: jest.fn(),
    createActionsClient: jest.fn(() => actionsClient),
    reserveBuildWorker: jest.fn(async (input) => input),
    createPackageBuildContext: jest.fn(async (input) => input),
    createKubernetesClient: jest.fn(() => jest.fn()),
    runKubernetesSmokeJob: jest.fn(async () => ({ smoke: true })),
    runPackageBuildKit: jest.fn(async (input) => {
      await input.createBuildContext({ contextRoot: "/context", lane: { id: "lane" } });
      const validation = await input.runSmokePackage({
        lane: { id: "lane", format: "deb", distribution: "debian", suite: "bookworm" },
        runId: "run-1",
        requestId: "12345678-1234-1234-1234-123456789abc",
        candidateDigest: `sha256:${"a".repeat(64)}`,
        candidateDir: "/work/run-1/candidate",
        builderImage: `ghcr.io/eliware/builder@sha256:${"b".repeat(64)}`,
      });
      expect(validation).toEqual({ smoke: true });
      return { built: true };
    }),
  };
  const options = {
    dryRun: false,
    force: true,
    config: {
      stateFile: "state",
      skipPublication: true,
      workspaceRoot: "/work",
      smokeResultRoot: "/state/smoke",
    },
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
    packageNodeRuntimeImage: "ghcr.io/eliware/centos10-node26:latest",
    packageNodeRuntimeDigest: `sha256:${"d".repeat(64)}`,
    baseImageReference: "base",
    baseDigest: "digest",
  };
  const runtime = {
    log: jest.fn(),
    notifyFailure: jest.fn(),
    withLocalStageLock: jest.fn(async (_stage, task) => task()),
    verifyAuthority: jest.fn(async () => {}),
  };
  const execution = createLaneExecution({
    options,
    runContext,
    resolvedInputs,
    runtime,
    dependencies: services,
  });

  await expect(execution.laneContext.publishedPackage("lane", {})).resolves.toBe("package");
  await expect(
    execution.laneContext.reserveBuildWorker({ lane: "debian-stable", signal: runtime.signal }),
  ).resolves.toMatchObject({ lane: "debian-stable" });
  await expect(
    execution.laneContext.reserveBuildWorker({
      lane: { id: "ubuntu-stable" },
      signal: runtime.signal,
    }),
  ).resolves.toMatchObject({ lane: "ubuntu-stable" });
  const packageFields = {
    channel: "stable",
    candidate_id: "debian-stable-1",
    candidate_dir: "/candidate",
    workspace_dir: "/work/debian",
    conductor_run_id: "run-1",
  };
  await expect(
    execution.laneContext.buildLocalPackage(
      {
        format: "deb",
        distribution: "debian",
        suite: "bookworm",
        sourceRef: "v1",
        sourceCommit: "abc",
        version: "1",
        packageVersion: "1-1",
      },
      packageFields,
    ),
  ).resolves.toEqual({ built: true });
  await expect(
    execution.laneContext.buildLocalPackage(
      {
        format: "rpm",
        distribution: "epel10",
        sourceRef: "v1",
        sourceCommit: "def",
        version: "1",
        packageVersion: "1-1",
      },
      { ...packageFields, candidate_id: "epel10-stable-1", candidate_dir: "/candidate-rpm" },
    ),
  ).resolves.toEqual({ built: true });
  const dryExecution = createLaneExecution({
    options: { ...options, dryRun: true },
    runContext,
    resolvedInputs,
    runtime,
    dependencies: services,
  });
  await expect(dryExecution.laneContext.buildLocalPackage({}, {})).resolves.toEqual({
    dry_run: true,
  });
  expect(services.runPackageBuildKit).toHaveBeenCalledTimes(2);
  expect(services.runPackageBuildKit).toHaveBeenNthCalledWith(
    1,
    expect.objectContaining({
      nodeRuntimeImage: resolvedInputs.packageNodeRuntimeImage,
      nodeRuntimeDigest: resolvedInputs.packageNodeRuntimeDigest,
    }),
  );
  expect(runtime.verifyAuthority).toHaveBeenCalledTimes(4);
  expect(services.createPackageBuildContext).toHaveBeenCalledWith(
    expect.objectContaining({ contextRoot: "/context", lane: { id: "lane" } }),
  );
  expect(services.createKubernetesClient).toHaveBeenCalledWith({
    apiRoot: "https://kubernetes.default.svc:443",
    token: "service-token",
  });
  expect(services.runKubernetesSmokeJob).toHaveBeenCalledWith(
    expect.objectContaining({
      runId: "run-1",
      candidateDir: "/work/run-1/candidate",
      workspaceRoot: "/work",
      smokeResultRoot: "/state/smoke",
    }),
  );
  expect(runtime.withLocalStageLock).not.toHaveBeenCalled();
  await expect(execution.runLane("lane")).resolves.toBe("lane result");
  expect(runtime.verifyAuthority).toHaveBeenCalledTimes(6);
  await expect(execution.publicationQueue()).resolves.toBe("queued");
  expect(execution).toMatchObject({ stageCheckpoints, publicationErrors });
  expect(execution.laneContext).toMatchObject({
    ...options.config,
    ...runContext,
    ...resolvedInputs,
    dryRun: false,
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
  expect(runConductorLane).toHaveBeenCalledWith("lane", execution.laneContext);
  expect(execution.laneContext.writeImageProvenance).toBe(writeImageProvenance);
  expect(execution.laneContext.writeImageFailureProvenance).toBe(writeImageFailureProvenance);
});
