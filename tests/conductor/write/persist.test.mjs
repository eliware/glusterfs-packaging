import { expect, jest, test } from "@jest/globals";
import persistConductorState from "../../../src/conductor/write/persist.mjs";

test("writes public state when the run is not a dry run", async () => {
  const atomicWrite = jest.fn(async () => {});
  const state = { run_id: "run-1" };
  await expect(
    persistConductorState({ dryRun: false, stateFile: "/state.json", atomicWrite, state }),
  ).resolves.toBe(state);
  expect(atomicWrite).toHaveBeenCalledWith("/state.json", '{\n  "run_id": "run-1"\n}\n');
});

test("skips state writes during dry runs", async () => {
  const atomicWrite = jest.fn(async () => {});
  const state = { run_id: "run-1" };
  await expect(
    persistConductorState({ dryRun: true, stateFile: "/state.json", atomicWrite, state }),
  ).resolves.toBe(state);
  expect(atomicWrite).not.toHaveBeenCalled();
});
