import { test, expect, jest } from "@jest/globals";
import createStageCheckpoints from "../../../src/conductor/stage/checkpoints.mjs";

test("stores and serializes stage checkpoints", async () => {
  const previous = { checkpoints: { old: true } };
  const readJson = jest.fn(async () => ({ checkpoints: { old: true } }));
  const atomicWrite = jest.fn(async () => {});
  const { stageCheckpoints, saveStageCheckpoint } = createStageCheckpoints({
    stateFile: "/state.json",
    previous,
    readJson,
    atomicWrite,
  });
  const first = { status: "smoke-test-passed", build_log: "/private/build.log" };
  const second = { status: "publication-ready" };
  await Promise.all([
    saveStageCheckpoint({ id: "lane1" }, first),
    saveStageCheckpoint({ id: "lane1" }, second),
  ]);
  expect(stageCheckpoints.get("lane1")).toBe(second);
  expect(atomicWrite).toHaveBeenCalledTimes(2);
  expect(JSON.parse(atomicWrite.mock.calls[0][1]).checkpoints.lane1).not.toHaveProperty(
    "build_log",
  );
  expect(JSON.parse(atomicWrite.mock.calls[1][1]).checkpoints.lane1).toEqual(second);
});
test("preserves the supplied state fallback", async () => {
  const previous = { checkpoints: {} };
  const readJson = jest.fn(async (_file, fallback) => fallback);
  const { saveStageCheckpoint } = createStageCheckpoints({
    stateFile: "/state.json",
    previous,
    readJson,
    atomicWrite: async () => {},
  });
  await saveStageCheckpoint({ id: "lane" }, { status: "built" });
  expect(readJson).toHaveBeenCalledWith("/state.json", previous);
});
