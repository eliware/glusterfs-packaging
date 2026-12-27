import { test, expect, jest } from "@jest/globals";
import showResetUsage from "../../src/reset/usage.mjs";

test("prints the reset warning, required roots, and forced command", () => {
  const errorLog = jest.fn();
  const exit = jest.fn();
  showResetUsage(errorLog, exit);
  const text = errorLog.mock.calls.map(([line]) => line).join("\n");
  expect(text).toContain("WARNING: reset-default removes the published repository");
  expect(text).toContain("RESET_PUBLICATION_ROOT=/path/to/publication-root");
  expect(text).toContain("RESET_CLEAR_CCACHE=1");
  expect(text).toContain("node bin/reset-default.mjs --force");
  expect(exit).toHaveBeenCalledWith(2);
});
