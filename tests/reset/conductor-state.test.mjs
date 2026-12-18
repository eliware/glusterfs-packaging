import { METADATA_VERSION } from "../../src/metadata/version/value.mjs";
import { expect, jest, test } from "@jest/globals";
import resetConductorState from "../../src/reset/conductor-state.mjs";

test("replaces conductor state with the empty versioned record", async () => {
  const write = jest.fn();
  await resetConductorState({
    conductorRoot: "/state",
    makeDirectory: jest.fn(),
    list: async () => [],
    remove: jest.fn(),
    write,
  });
  expect(JSON.parse(write.mock.calls[0][1])).toEqual({
    metadata_version: METADATA_VERSION,
    schema: 1,
    checkpoints: {},
    runs: [],
  });
});
