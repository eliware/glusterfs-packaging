import { test, expect, jest } from "@jest/globals";
import recover from "../../../src/conductor/package/recover.mjs";
import prepare from "../../../src/conductor/prepare-lane/package.mjs";
import checkpoints from "../../../src/conductor/package/workflow-checkpoints.mjs";
import build from "../../../src/conductor/run/package/job.mjs";
import { lane, createInput } from "../../../test-fixtures/conductor/package-local.mjs";
const pending = {
  status: "package-build-pending",
  request_id: "123",
  candidate_run_id: "555",
  attempt: 1,
  lane_id: lane.id,
  source_commit: lane.sourceCommit,
  conductor_revision: "c".repeat(40),
};
const evidence = {
  ...pending,
  status: "failed",
  worker_terminated: true,
  publication_started: false,
};
const checkpoint = { status: "failed", package_candidate: pending };
const options = {
  verifyStorage: jest.fn(),
  lane,
  workspaceRoot: "/work",
  stateRoot: "/state",
  runId: "888",
  checkpoint,
  previousCheckpoint: checkpoint,
  exists: async (file) => file === "/state/recovery/123-1.json",
  readFile: async () => JSON.stringify(evidence),
  publishedPackage: async () => null,
  writeFile: jest.fn(),
  log: jest.fn(),
  assertValidationRecord: jest.fn(),
};
test("blocks uncertain builds and partial publication", async () => {
  for (const change of [
    { status: "active" },
    { pending_publication: {} },
    { images: { a: { pending_publication: {} } } },
    ...[
      { request_id: "x" },
      { candidate_run_id: "x" },
      { source_commit: null },
      { conductor_revision: null },
      { validation: {} },
      { build: {} },
      { attempt: 0 },
      { lane_id: "other" },
    ].map((fields) => ({ package_candidate: { ...pending, ...fields } })),
  ]) {
    await expect(recover({ ...options, checkpoint: { ...checkpoint, ...change } })).rejects.toThrow(
      "termination",
    );
  }
  for (const value of [true, false])
    await expect(recover({ ...options, exists: async () => value })).rejects.toThrow("termination");
  for (const change of [
    { worker_terminated: false },
    { publication_started: true },
    { status: "active" },
    { conductor_revision: "a".repeat(40) },
  ]) {
    await expect(
      recover({ ...options, readFile: async () => JSON.stringify({ ...evidence, ...change }) }),
    ).rejects.toThrow("termination");
  }
  await expect(recover({ ...options, packageCheckpoint: {} })).rejects.toThrow("termination");
});
test("checks operator evidence before a fresh request", async () => {
  for (const dryRun of [true, false]) {
    const saveStageCheckpoint = jest.fn();
    const buildLocalPackage = jest.fn(async () => ({ validation: { passed: true } }));
    const result = await prepare({ ...options, dryRun, saveStageCheckpoint, buildLocalPackage });
    expect(result.checkpoint.package_failures[0].request_id).toBe("123");
    expect(saveStageCheckpoint).toHaveBeenCalledTimes(dryRun ? 0 : 1);
    expect(buildLocalPackage).toHaveBeenCalledWith(
      lane,
      expect.objectContaining({ conductor_run_id: "888" }),
    );
  }
  expect(
    (await recover({ ...options, checkpoint: { ...checkpoint, package_failures: [pending] } }))
      .package_failures,
  ).toHaveLength(2);
});
test("archives confirmed build and signing failures across revisions", async () => {
  const fail = async () => {
    throw Object.assign(new Error("failed"), { remoteBuildMayBeRunning: false });
  };
  for (const step of ["dispatch", "signBuildProof", "runSmokePackage"]) {
    const stages = new Map();
    const callbacks = checkpoints({
      lane,
      stageCheckpoints: stages,
      save: async (_, value) => stages.set(lane.id, value),
    });

    const input = createInput({
      ...callbacks,
      [step]:
        step === "runSmokePackage"
          ? async () => {
              throw Object.assign(new Error("failed"), { terminalSmokeFailure: true });
            }
          : fail,
    });
    if (step === "runSmokePackage")
      input.exists = async (file) =>
        file === input.fields.candidate_dir && input.rename.mock.calls.length > 0;
    await expect(build(input)).rejects.toThrow("failed");
    const state = stages.get(lane.id);
    expect(state.package_candidate).toBeNull();
    expect(state.package_failures.at(-1)).toMatchObject({
      ...evidence,
      stage: step === "runSmokePackage" ? "smoke-test" : "build",
      status: "package-build-failed",
    });
    const next = createInput({
      ...callbacks,
      createRequestId: () => "456",
      env: (key, value) =>
        key === "CONDUCTOR_SOURCE_REVISION" ? "d".repeat(40) : input.env(key, value),
    });
    const result = await prepare({
      ...options,
      previousCheckpoint: state,
      buildLocalPackage: async () => build(next),
    });
    expect(next.runSmokePackage).toHaveBeenCalledWith(
      expect.objectContaining({ attempt: 2, requestId: "456" }),
    );
    expect(stages.get(lane.id).package_candidate.attempt).toBe(2);
    expect(result.result).toMatchObject({
      attempt: 2,
      build: { attempt: 2 },
      request_id: "456",
      conductor_revision: "d".repeat(40),
    });
  }
});
test("keeps uncertain work and candidate evidence", async () => {
  for (const change of [
    {
      dispatch: async () => {
        throw new Error("unknown");
      },
      signal: AbortSignal.abort(),
    },
    {
      signBuildProof: async () => {
        throw new Error("failed");
      },
      exists: async (path) => path === "/tmp/candidate",
    },
  ]) {
    const recordFailedBuild = jest.fn();
    await expect(build(createInput({ ...change, recordFailedBuild }))).rejects.toThrow();
    expect(recordFailedBuild).not.toHaveBeenCalled();
  }
});

test("requires exact writer evidence after a restart", async () => {
  const job = {
    job_uid: "original",
    pod_uid: "first",
    run_id: "555",
    bundle_sha256: "f".repeat(64),
  };
  const input = {
    ...options,
    checkpoint: { ...checkpoint, package_candidate: { ...pending, job } },
  };
  for (const other of [undefined, { ...job, pod_uid: "replacement" }, { ...job, job_uid: "new" }]) {
    await expect(
      recover({ ...input, readFile: async () => JSON.stringify({ ...evidence, job: other }) }),
    ).rejects.toThrow("termination");
  }
  await expect(
    recover({ ...input, readFile: async () => JSON.stringify({ ...evidence, job }) }),
  ).resolves.toMatchObject({ package_candidate: null });
});
