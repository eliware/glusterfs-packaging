import { test, expect } from "@jest/globals";
import result from "../../../src/conductor/complete/result.mjs";
test.each([
  [true, false, false, 1],
  [false, false, true, 1],
  [false, true, false, 0],
  [false, false, false, 0],
])(
  "maps failure %s, partial %s and finalization failure %s to readiness",
  (failed, partial, finalizationFailed, exitCode) => {
    const target = { exitCode: 0 };
    const ready = !failed && !partial && !finalizationFailed;
    expect(result({ failed, partial, finalizationFailed }, target)).toEqual({
      successful: ready,
      publicationReady: ready,
    });
    expect(target.exitCode).toBe(exitCode);
  },
);
test("preserves an existing exit code on success", () => {
  const previous = process.exitCode;
  expect(result({ failed: false, partial: false, finalizationFailed: false }).successful).toBe(
    true,
  );
  expect(process.exitCode).toBe(previous);
});
