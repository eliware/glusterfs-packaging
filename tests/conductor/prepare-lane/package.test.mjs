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
