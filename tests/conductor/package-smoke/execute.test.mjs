import { test, expect, jest } from "@jest/globals";
import execute from "../../../src/conductor/package-smoke/execute.mjs";
test("runs the local launcher with a deadline and returns its result path", async () => {
  const run = jest.fn();
  const signal = new AbortController().signal;
  const file = await execute(
    { repoRoot: "/app", run },
    { candidateDir: "/work", lane: { format: "rpm" } },
    signal,
  );
  expect(file).toBe("/work/validation.json");
  expect(run).toHaveBeenCalledWith(process.execPath, ["/app/bin/smoke-test.mjs"], {
    signal,
    timeout: 120000,
    env: expect.objectContaining({ SMOKE_RESULT: file, PACKAGE_FORMAT: "rpm" }),
  });
});
