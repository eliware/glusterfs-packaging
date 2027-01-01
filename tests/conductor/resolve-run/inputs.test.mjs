import buildLanes from "../../../src/lane-config/build.mjs";
import { fixture as gluster } from "../../../test-fixtures/gluster.mjs";
import createLaneExecution from "../../../src/conductor/create-lane/execution.mjs";
import { createInput } from "../../../test-fixtures/conductor/package-local.mjs";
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
    name === "CONDUCTOR_IMAGE"
      ? "ghcr.io/eliware/glusterfs-packaging@" + packageNodeRuntimeDigest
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
  buildLanes: () => [{ id: "epel10-stable", baseKey: "centos", version: "11.2" }],
  force: false,
  packageCheckpointInputsMatch: () => true,
  isImageCheckpointValid: jest.fn(() => true),
  ...overrides,
});

test("resolves upstream inputs and selected lanes", async () => {
  const output = await resolveConductorRunInputs(setup());
  expect(output).toMatchObject({
    inputs: { stableTag: "v11.2", sourceCommit: commit },
    lanes: [{ id: "epel10-stable" }],
  });
  expect(output.baseImageReference(output.lanes[0])).toBe("ghcr.io/eliware/glusterfs-packaging");
  expect(output.baseDigest(output.lanes[0])).toBe(packageNodeRuntimeDigest);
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

test("runs the local compiler without a Job client", async () => {
  const settings = {
    CONDUCTOR_LANES: "epel10-stable",
    CONDUCTOR_SOURCE_REVISION: commit,
    CONDUCTOR_IMAGE: `ghcr.io/eliware/glusterfs-packaging@sha256:${"b".repeat(64)}`,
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
  const build = jest.fn(async () => {
    throw new Error("local compile");
  });
  const { laneContext } = createLaneExecution({
    options: { dryRun: false, config: { skipPublication: true } },
    runContext: { runId: "555", previous: {} },
    resolvedInputs,
    runtime: { log: jest.fn(), signal: new AbortController().signal, verifyAuthority: jest.fn() },
    dependencies: {
      env,
      build,
      cache: async () => jest.fn(),
      verifyStorage: gluster().verifyStorage,
      readFile: fixture.readFile,
      writeFile: fixture.writeFile,
      run,
      mkdir: fixture.mkdir,
      rm: fixture.rm,
      exists: fixture.exists,
      createRequestId: fixture.createRequestId,
      createStageCheckpoints: () => ({
        stageCheckpoints: new Map(),
        saveStageCheckpoint: jest.fn(),
      }),
    },
  });
  await expect(
    laneContext.buildLocalPackage(resolvedInputs.lanes[0], fixture.fields),
  ).rejects.toThrow("local compile");
});
test.each(["epel10-stable", "epel10-rolling"])(
  "only resolves the requested source for %s",
  async (id) => {
    const input = setup({ buildLanes });
    const run = jest.fn(input.run);
    const checkGitHubRateLimit = jest.fn(input.checkGitHubRateLimit);
    const output = await resolveConductorRunInputs({
      ...input,
      run,
      checkGitHubRateLimit,
      env: (name, fallback) => (name === "CONDUCTOR_LANES" ? id : input.env(name, fallback)),
    });
    expect(output.lanes.map((l) => l.id)).toEqual([id]);
    expect(output.lanes[0].sourceCommit).toBe(commit);
    expect(checkGitHubRateLimit).toHaveBeenCalledTimes(id === "epel10-stable" ? 1 : 0);
    expect(run.mock.calls.map(([, args]) => args.at(-1)).includes("refs/heads/devel")).toBe(
      id === "epel10-rolling",
    );
  },
);
test("preserves rolling when stable lookup fails", async () => {
  const input = setup({ buildLanes });
  const error = new Error("quota");
  const result = await resolveConductorRunInputs({
    ...input,
    env: (name, fallback) => (name === "CONDUCTOR_LANES" ? fallback : input.env(name, fallback)),
    checkGitHubRateLimit: async () => {
      throw error;
    },
  });
  expect(result.lanes[0].upstreamError).toBe(error);
  expect(result.lanes[1].sourceCommit).toBe(commit);
});
test("plans the available lane during the service dry run and retries both sources in the wet run", async () => {
  const input = setup({ buildLanes });
  const options = {
    ...input,
    env: (name, fallback) =>
      name === "CONDUCTOR_SERVICE_CHILD"
        ? "1"
        : name === "CONDUCTOR_LANES"
          ? fallback
          : input.env(name, fallback),
    run: jest.fn(async (command, args) => {
      if (args.at(-1) === "refs/heads/devel") throw new Error("unavailable");
      return input.run(command, args);
    }),
  };
  const plan = await resolveConductorRunInputs({ ...options, dryRun: true });
  expect(plan.lanes.map((l) => l.id)).toEqual(["epel10-stable"]);
  expect(options.log).toHaveBeenCalledWith("source unavailable during preflight", "epel10-rolling");
  const wet = await resolveConductorRunInputs({ ...options, dryRun: false });
  expect(wet.lanes[1].upstreamError.message).toBe("unavailable");
  expect(
    options.run.mock.calls.filter(([, args]) => args.at(-1) === "refs/heads/devel"),
  ).toHaveLength(2);
});
