import { test, expect, jest } from "@jest/globals";
import path from "node:path";
import prepareLanePackage from "../../../src/conductor/prepare-lane/package.mjs";

const lane = {
  id: "debian-stable",
  channel: "stable",
  sourceRef: "main",
  sourceCommit: "abcdef123456",
  version: "1",
  packageVersion: "1-1",
  format: "deb",
  distribution: "debian",
  suite: "bookworm",
};
const setup = (overrides = {}) => ({
  verifyStorage: jest.fn(),
  lane,
  previousCheckpoint: {},
  stageCheckpoint: undefined,
  force: false,
  noRebuild: false,
  workspaceRoot: "/work",
  runId: "run1",
  publishedPackage: async () => null,
  exists: async () => false,
  readFile: async () => JSON.stringify({ build_log: "/private/build.log" }),
  tempDir: async () => "/tmp/validation",
  writeFile: jest.fn(async () => {}),
  log: jest.fn(),
  attachPublishedPackageCheckpoint: (checkpoint, value) => ({ ...checkpoint, package: value }),
  buildLocalPackage: async () => ({ validation: { status: "passed" } }),
  dryRun: false,
  assertValidationRecord: jest.fn(),
  ...overrides,
});

test("prepares lane output from a published package checkpoint", async () => {
  const packageCheckpoint = {
    build: { id: 1 },
    validation: { status: "passed" },
    smoke2: [{ status: "passed" }],
    published_root: "/repo",
  };
  const buildLocalPackage = jest.fn(async () => ({ validation: { status: "passed" } }));
  const result = await prepareLanePackage(
    setup({
      previousCheckpoint: { package_candidate: { status: "old" } },
      publishedPackage: async () => packageCheckpoint,
      buildLocalPackage,
    }),
  );
  expect(result).toMatchObject({
    packageCheckpoint,
    result: { id: 1 },
    validationFile: path.join("/tmp/validation", "validation.json"),
  });
  expect(result.checkpoint).not.toHaveProperty("package_candidate");
  expect(buildLocalPackage).not.toHaveBeenCalled();
});

test("resumes a valid pending package", async () => {
  const pending = {
    status: "smoke2-passed",
    source_commit: lane.sourceCommit,
    candidate_run_id: "run0",
    candidate_dir: path.join("/work", "run0", lane.id),
    validation: { ok: true },
  };
  const result = await prepareLanePackage(
    setup({ previousCheckpoint: { package_candidate: pending }, exists: async () => true }),
  );
  expect(result).toMatchObject({
    candidate: path.join("/work", "run0", lane.id),
    result: { build_log: "/private/build.log" },
    validationFile: path.join("/work", "run0", lane.id, "validation.json"),
    smoke: { ok: true },
  });
});

test("resumes a candidate after Smoke-1 passed", async () => {
  const proof = {
    provider: "buildkit",
    packaging_commit: "c".repeat(40),
    source_commit: lane.sourceCommit,
    lane: lane.id,
    request_id: "123",
    attempt: 1,
    inputs: {
      source_ref: lane.sourceRef,
      distribution: lane.distribution,
      package_version: lane.packageVersion,
      gluster_version: lane.version,
    },
  };
  const result = {
    build: proof,
    source_commit: lane.sourceCommit,
    package_version: lane.packageVersion,
  };
  const pending = {
    request_id: "123",
    attempt: 1,
    status: "smoke1-passed",
    source_commit: lane.sourceCommit,
    candidate_run_id: "run0",
    candidate_dir: path.join("/work", "run0", lane.id),
    validation: { run_id: "run0" },
    build: result,
  };
  const verifyBuildProof = jest.fn(async () => true);
  await expect(
    prepareLanePackage(
      setup({
        previousCheckpoint: { package_candidate: pending },
        exists: async () => true,
        verifyBuildProof,
        run: jest.fn(),
        env: () => "c".repeat(40),
        readFile: async (file) => JSON.stringify(file.endsWith("proof.json") ? proof : result),
      }),
    ),
  ).resolves.toMatchObject({
    candidate: path.join("/work", "run0", lane.id),
    smoke: { run_id: "run0" },
  });
  expect(verifyBuildProof).toHaveBeenCalledWith({
    candidateDir: path.join("/work", "run0", lane.id),
    run: expect.any(Function),
  });
});

test("resumes a pending GitHub workflow with its original request and candidate path", async () => {
  const pending = {
    status: "package-workflow-pending",
    source_commit: lane.sourceCommit,
    candidate_run_id: "run0",
    candidate_dir: path.join("/work", "run0", lane.id),
    workflow_request_id: "11111111-1111-4111-8111-111111111111",
  };
  const buildLocalPackage = jest.fn(async () => ({ validation: { status: "passed" } }));
  const result = await prepareLanePackage(
    setup({ previousCheckpoint: { package_candidate: pending }, buildLocalPackage }),
  );
  expect(buildLocalPackage).toHaveBeenCalledWith(
    lane,
    expect.objectContaining({
      candidate_dir: path.join("/work", "run0", lane.id),
      conductor_run_id: "run0",
    }),
    pending,
  );
  expect(result).toMatchObject({
    candidate: path.join("/work", "run0", lane.id),
    smoke: { status: "passed" },
  });
});

test("resumes legacy pending package state without carrying its old request identifier", async () => {
  const pending = {
    status: "package-workflow-pending",
    source_commit: lane.sourceCommit,
    candidate_run_id: "run0",
    candidate_dir: path.join("/work", "run0", lane.id),
  };
  const log = jest.fn();
  await prepareLanePackage(
    setup({
      previousCheckpoint: { package_candidate: pending },
      buildLocalPackage: async () => ({ validation: { status: "passed" } }),
      log,
    }),
  );
  expect(log).toHaveBeenCalledWith(`${lane.id}: package build resumed`, "request=new");
});

test("rejects incompatible workflow state and missing resumed Smoke-1 evidence", async () => {
  const incompatible = {
    status: "package-workflow-pending",
    source_commit: lane.sourceCommit,
    candidate_run_id: "run0",
    candidate_dir: "/work/elsewhere",
  };
  await expect(
    prepareLanePackage(setup({ previousCheckpoint: { package_candidate: incompatible } })),
  ).rejects.toThrow("pending package workflow state is incompatible");

  const pending = {
    status: "package-workflow-pending",
    source_commit: lane.sourceCommit,
    candidate_run_id: "run0",
    candidate_dir: path.join("/work", "run0", lane.id),
    workflow_request_id: "11111111-1111-4111-8111-111111111111",
  };
  await expect(
    prepareLanePackage(
      setup({
        previousCheckpoint: { package_candidate: pending },
        buildLocalPackage: async () => ({}),
      }),
    ),
  ).rejects.toThrow("no Smoke-1 result");
});

test("rejects a pending candidate with an invalid run identifier", async () => {
  const buildLocalPackage = jest.fn(async () => ({ validation: { status: "passed" } }));
  const result = await prepareLanePackage(
    setup({
      previousCheckpoint: {
        package_candidate: {
          status: "smoke2-passed",
          source_commit: lane.sourceCommit,
          candidate_run_id: "../outside",
        },
      },
      exists: async () => true,
      buildLocalPackage,
    }),
  );
  expect(buildLocalPackage).toHaveBeenCalled();
  expect(result.candidate).toBe(path.join("/work", "run1", lane.id));
});

test("builds a package locally and validates its result", async () => {
  const assertValidationRecord = jest.fn();
  const result = await prepareLanePackage(setup({ assertValidationRecord }));
  expect(result.candidate).toBe(path.join("/work", "run1", "debian-stable"));
  expect(assertValidationRecord).toHaveBeenCalledWith(
    { status: "passed" },
    { coreField: "package_core", label: "debian-stable package" },
  );
});

test("supports non-DEB dry runs and rejects missing build results", async () => {
  const rpmLane = { ...lane, format: "rpm" };
  await expect(
    prepareLanePackage(setup({ lane: rpmLane, dryRun: true, buildLocalPackage: async () => ({}) })),
  ).resolves.toMatchObject({ smoke: { dry_run: true } });
  await expect(prepareLanePackage(setup({ buildLocalPackage: async () => ({}) }))).rejects.toThrow(
    "no package smoke-test result",
  );
  await expect(prepareLanePackage(setup({ noRebuild: true }))).rejects.toThrow("--no-rebuild");
});

test("uses defaults for sparse checkpoints and preview dispatch", async () => {
  const published = await prepareLanePackage(
    setup({
      publishedPackage: async () => ({ validation: null }),
      tempDir: async () => "/tmp",
    }),
  );
  expect(published.result).toEqual({});
  expect(published.smoke2).toEqual([]);
  const previewLane = { ...lane, channel: "preview" };
  let fields;
  await prepareLanePackage(
    setup({
      lane: previewLane,
      buildLocalPackage: async (_lane, input) => {
        fields = input;
        return { validation: null };
      },
      dryRun: true,
    }),
  );
  expect(fields.channel).toBe("rolling");
});

test("preserves unresolved publication evidence", async () => {
  const buildLocalPackage = jest.fn();
  await expect(
    prepareLanePackage(
      setup({
        previousCheckpoint: { package_candidate: { status: "smoke2-passed", build: {} } },
        buildLocalPackage,
      }),
    ),
  ).rejects.toThrow("requires recovery");
  expect(buildLocalPackage).not.toHaveBeenCalled();
});
