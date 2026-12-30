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
  env: (name, fallback) => (name === "CONDUCTOR_LANES" ? "debian-stable" : fallback),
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
  buildLanes: () => [{ id: "debian-stable", baseKey: "base", version: "11.2" }],
  force: false,
  packageCheckpointInputsMatch: () => true,
  isImageCheckpointValid: jest.fn(() => true),
  ...overrides,
});

test("resolves upstream inputs and selected lanes", async () => {
  const output = await resolveConductorRunInputs(setup());
  expect(output).toMatchObject({
    inputs: { stableTag: "v11.2", sourceCommit: commit, rollingCommit: commit },
    lanes: [{ id: "debian-stable" }],
    packageNodeRuntimeImage: "ghcr.io/eliware/centos10-node26:latest",
    packageNodeRuntimeDigest,
  });
  expect(output.baseImageReference(output.lanes[0])).toBe("repo:tag");
  expect(output.baseDigest(output.lanes[0])).toBe("sha256:base");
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
  expect(input.log).toHaveBeenCalledTimes(4);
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

test("applies forced checkpoint validation inputs", async () => {
  const validate = jest.fn(() => true);
  const output = await resolveConductorRunInputs(
    setup({
      force: true,
      isImageCheckpointValid: validate,
      packageCheckpointInputsMatch: () => true,
    }),
  );
  expect(output.packageInputsMatch({}, output.lanes[0])).toBe(false);
  expect(
    output.imageInputsMatch({
      checkpoint: {},
      lane: output.lanes[0],
      distribution: "debian",
      baseKey: "base",
    }),
  ).toBe(true);
  expect(validate).toHaveBeenCalledWith(
    expect.objectContaining({ force: true, baseImage: "repo:tag" }),
  );
});

test("binds each lane to its configured builder image", async () => {
  const builders = {
    RPM_BUILDER_IMAGE: "rpm@sha256:rpm",
    DEBIAN_BUILDER_IMAGE: "debian@sha256:debian",
    UBUNTU_BUILDER_IMAGE: "ubuntu@sha256:ubuntu",
  };
  const lanes = [
    { id: "epel10-stable", format: "rpm", baseKey: "base", version: "11.2" },
    {
      id: "debian-stable",
      format: "deb",
      distribution: "debian",
      baseKey: "base",
      version: "11.2",
    },
    {
      id: "ubuntu-stable",
      format: "deb",
      distribution: "ubuntu",
      baseKey: "base",
      version: "11.2",
    },
  ];
  const output = await resolveConductorRunInputs(
    setup({
      env: (name, fallback) =>
        name === "CONDUCTOR_LANES"
          ? lanes.map(({ id }) => id).join(",")
          : builders[name] || fallback,
      buildLanes: () => lanes,
    }),
  );
  expect(output.lanes.map(({ builderImage }) => builderImage)).toEqual([
    builders.RPM_BUILDER_IMAGE,
    builders.DEBIAN_BUILDER_IMAGE,
    builders.UBUNTU_BUILDER_IMAGE,
  ]);
});

test("passes the resolved Node runtime by digest to the Debian Job without reserving BuildKit", async () => {
  const settings = {
    CONDUCTOR_LANES: "debian-stable",
    CONDUCTOR_SOURCE_REVISION: commit,
    DEBIAN_BUILDER_IMAGE: `ghcr.io/eliware/glusterfs-debian-bookworm-package-builder@sha256:${"b".repeat(64)}`,
  };
  const env = (name, fallback) => settings[name] ?? fallback;
  const resolvedInputs = await resolveConductorRunInputs(
    setup({
      env,
      buildLanes: () => [
        {
          id: "debian-stable",
          format: "deb",
          distribution: "debian",
          suite: "bookworm",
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
      expect(body.spec.template.spec.initContainers[0].image).toBe(
        "ghcr.io/eliware/centos10-node26@" + packageNodeRuntimeDigest,
      );
      expect(body.spec.template.spec.containers[0].image).toBe(settings.DEBIAN_BUILDER_IMAGE);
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
