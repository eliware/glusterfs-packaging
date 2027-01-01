import { fixture as gluster } from "../../../test-fixtures/gluster.mjs";
import createLaneExecution from "../../../src/conductor/create-lane/execution.mjs";
import { createInput } from "../../../test-fixtures/conductor/package-buildkit.mjs";
import { test, expect, jest } from "@jest/globals";
import resolveConductorRunInputs from "../../../src/conductor/resolve-run/inputs.mjs";

jest.useFakeTimers();
jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
const releases = [
  { tag_name: "v11.1", draft: false, prerelease: false, published_at: "2025-12-01" },
  { tag_name: "v11.2", draft: false, prerelease: false, published_at: "2026-01-01" },
];
const commit = "a".repeat(40);
const packageNodeRuntimeDigest = `sha256:${"d".repeat(64)}`;
const setup = (overrides = {}) => ({
  env: (name, fallback) =>
    name === "RPM_BUILDER_IMAGE"
      ? "ghcr.io/eliware/glusterfs-el10-package-builder@" + packageNodeRuntimeDigest
      : name === "CONDUCTOR_LANES"
        ? "epel10-stable"
        : fallback,
  log: jest.fn(),
  retryUpstream: async (_label, operation) => operation(),
  run: async (_command, args) =>
    args[0] === "--fail" ? { stdout: JSON.stringify(releases) } : { stdout: `${commit}\n` },
  checkGitHubRateLimit: async () => ({ checked: false }),
  checkDockerHubPreflight: async () => ({ checked: false }),
  resolveBaseImageDigests: async () => ({
    base: "sha256:base",
    packageNodeRuntime: packageNodeRuntimeDigest,
  }),
  dockerAuthFile: "/auth",
  isDockerHubReference: () => true,
  defaultBaseImages: { base: "repo:tag" },
  assertFloatingBaseImageReferences: jest.fn(),
  dateStamp: () => "20260101",
  buildLanes: () => [{ id: "epel10-stable", baseKey: "base", version: "11.2" }],
  force: false,
  packageCheckpointInputsMatch: () => true,
  isImageCheckpointValid: jest.fn(() => true),
  ...overrides,
});

test("resolves upstream inputs and selected lanes", async () => {
  const output = await resolveConductorRunInputs(setup());
  expect(output).toMatchObject({
    inputs: { stableTag: "v11.2", sourceCommit: commit, rollingCommit: commit },
    lanes: [{ id: "epel10-stable" }],
  });
  expect(output.baseImageReference(output.lanes[0])).toBeUndefined();
  expect(output.baseDigest(output.lanes[0])).toBeUndefined();
  expect(output.packageInputsMatch({}, output.lanes[0])).toBe(true);
});

test("uses non-peeled tags and quota details", async () => {
  const run = async (_command, args) => {
    if (args[0] === "--fail") return { stdout: JSON.stringify(releases) };
    if (args.some((value) => String(value).includes("^{}"))) return { stdout: "\n" };
    return { stdout: `${commit}\n` };
  };
  const input = setup({
    run,
    checkGitHubRateLimit: async () => ({
      checked: true,
      remaining: 2,
      limit: 5,
      reset: 1767225600,
    }),
    checkDockerHubPreflight: async () => ({ checked: true, remaining: 3, limit: 10 }),
  });
  const output = await resolveConductorRunInputs(input);
  expect(output.inputs.sourceCommit).toBe(commit);
  expect(input.log).toHaveBeenCalledTimes(3);
});

test("rejects missing releases and empty lane selections", async () => {
  await expect(
    resolveConductorRunInputs(setup({ run: async () => ({ stdout: "[]" }) })),
  ).rejects.toThrow("no stable GlusterFS release");
  await expect(
    resolveConductorRunInputs(
      setup({ env: (name, fallback) => (name === "CONDUCTOR_LANES" ? "missing" : fallback) }),
    ),
  ).rejects.toThrow("no conductor lanes selected");
});

test("uses only the pinned RPM builder without reserving BuildKit", async () => {
  const settings = {
    CONDUCTOR_LANES: "epel10-stable",
    CONDUCTOR_SOURCE_REVISION: commit,
    RPM_BUILDER_IMAGE: `ghcr.io/eliware/glusterfs-el10-package-builder@sha256:${"b".repeat(64)}`,
  };
  const env = (name, fallback) => settings[name] ?? fallback;
  const resolvedInputs = await resolveConductorRunInputs(
    setup({
      env,
      buildLanes: () => [
        {
          id: "epel10-stable",
          format: "rpm",
          distribution: "epel10",

          channel: "stable",
          sourceRef: "v11.2",
          sourceCommit: commit,
          version: "11.2",
          packageVersion: "11.2-1",
        },
      ],
    }),
  );
  const fixture = createInput();
  const run = jest.fn();
  const request = jest.fn(async (url, { body }) => {
    if (url.endsWith("/jobs")) {
      expect(body.spec.template.spec.initContainers).toBeUndefined();
      expect(body.spec.template.spec.containers[0].image).toBe(settings.RPM_BUILDER_IMAGE);
      expect(body.spec.template.spec.containers[0].env).toEqual(
        expect.arrayContaining([
          { name: "GLUSTER_EXPECTED_SOURCE", value: "fixture:/volume" },
          { name: "GLUSTER_RUN_ID", value: "555" },
        ]),
      );
      throw new Error("intercepted package Job");
    }
    return { metadata: { uid: "lease" }, spec: { holderIdentity: "package-123-1" } };
  });
  const { laneContext } = createLaneExecution({
    options: { dryRun: false, config: { skipPublication: true } },
    runContext: { runId: "555", previous: {} },
    resolvedInputs,
    runtime: { log: jest.fn(), signal: new AbortController().signal, verifyAuthority: jest.fn() },
    dependencies: {
      env,
      buildWorkerRequest: request,
      verifyStorage: gluster().verifyStorage,
      readFile: fixture.readFile,
      writeFile: fixture.writeFile,
      run,
      mkdir: fixture.mkdir,
      rm: fixture.rm,
      exists: fixture.exists,
      createRequestId: fixture.createRequestId,
      createPackageBuildContext: fixture.createBuildContext,
      reserveBuildWorker: fixture.reserveBuildWorker,
      createStageCheckpoints: () => ({
        stageCheckpoints: new Map(),
        saveStageCheckpoint: jest.fn(),
      }),
    },
  });
  await expect(
    laneContext.buildLocalPackage(resolvedInputs.lanes[0], fixture.fields),
  ).rejects.toThrow("intercepted package Job");
  expect(run.mock.calls.map(([command]) => command)).toEqual(["tar"]);
  expect(fixture.reserveBuildWorker).not.toHaveBeenCalled();
});
