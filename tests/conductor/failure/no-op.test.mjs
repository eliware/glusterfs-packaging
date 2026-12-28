import { test, expect, jest } from "@jest/globals";
import handleNoOpRun from "../../../src/conductor/failure/no-op.mjs";

test("handles a no-op release run", async () => {
  process.exitCode = 1;
  const log = jest.fn();
  const notifyConductor = jest.fn(async () => {});
  await expect(handleNoOpRun({ error: { runId: "r1" }, log, notifyConductor })).resolves.toEqual({
    completedNoOp: true,
  });
  expect(process.exitCode).toBe(0);
  expect(notifyConductor).toHaveBeenCalledWith(expect.objectContaining({ status: "success" }));
});
