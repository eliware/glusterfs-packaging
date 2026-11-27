import { test, expect, jest } from "@jest/globals";
import dispatchLaneWorkflow from "../../src/conductor/dispatch-lane-workflow.mjs";

const base = (overrides = {}) => ({
  workflow: "build.yml",
  artifact: "result",
  fields: { candidate_id: "c1", source_commit: "abcdef123456" },
  dryRun: false,
  repoRoot: "/repo",
  run: async () => ({ stdout: '{"run_id":7}\n' }),
  statusDirectory: "/status",
  runId: "r1",
  log: jest.fn(),
  notifyFailure: jest.fn(),
  ...overrides,
});

test("dispatches a workflow and parses its JSON result", async () => {
  await expect(dispatchLaneWorkflow(base())).resolves.toEqual({ run_id: 7 });
});

test("returns a dry-run result without invoking the command", async () => {
  const run = jest.fn();
  await expect(dispatchLaneWorkflow(base({ dryRun: true, run }))).resolves.toMatchObject({
    dry_run: true,
  });
  expect(run).not.toHaveBeenCalled();
});

test("notifies and rethrows command errors", async () => {
  const error = new Error("dispatch failed");
  const notifyFailure = jest.fn();
  await expect(
    dispatchLaneWorkflow(
      base({
        run: async () => {
          throw error;
        },
        notifyFailure,
      }),
    ),
  ).rejects.toBe(error);
  expect(notifyFailure).toHaveBeenCalled();
});

test("uses lane fields or the workflow name as its label", async () => {
  await dispatchLaneWorkflow(
    base({
      fields: { channel: "stable", version: "1", distribution: "debian" },
      run: async () => ({ stdout: "{}\n" }),
    }),
  );
  await dispatchLaneWorkflow(base({ fields: {}, run: async () => ({ stdout: "{}\n" }) }));
});
