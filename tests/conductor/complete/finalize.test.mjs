import { test, expect, jest } from "@jest/globals";
import fn from "../../../src/conductor/complete/finalize.mjs";
test("only finalizes successful runs", async () => {
  const finalizePublication = jest.fn(),
    log = jest.fn();
  for (const flags of [{ dryRun: true }, { failed: true }, { partial: true }])
    await fn({ ...flags, finalizePublication, log });
  expect(finalizePublication).not.toHaveBeenCalled();
  expect((await fn({ finalizePublication, log })).failed).toBe(false);
  expect(finalizePublication).toHaveBeenCalledTimes(1);
  expect((await fn({ log })).failed).toBe(true);
  expect(
    (
      await fn({
        log,
        finalizePublication: async () => {
          throw Error("signature");
        },
      })
    ).failed,
  ).toBe(true);
});
