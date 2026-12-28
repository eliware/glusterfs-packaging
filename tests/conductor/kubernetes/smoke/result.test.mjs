import { expect, jest, test } from "@jest/globals";
import collectSmokeJobResult from "../../../../src/conductor/kubernetes/smoke/result.mjs";

const input = (overrides = {}) => ({
  request: jest.fn(async (url) =>
    url.includes("pods?") ? { items: [{ metadata: { name: "pod" } }] } : "smoke output",
  ),
  namespace: "smoke",
  name: "smoke-job",
  lane: { id: "epel10" },
  runId: "run-1",
  resultFile: "/results/validation.json",
  readFile: jest.fn(async () => '{"run_id":"run-1"}'),
  log: jest.fn(),
  ...overrides,
});

test("collects pod logs and validates the smoke result", async () => {
  const values = input();
  await expect(collectSmokeJobResult(values)).resolves.toEqual({ run_id: "run-1" });
  expect(values.log).toHaveBeenCalledWith("[conductor] epel10 smoke Job smoke-job: smoke output");
  expect(values.readFile).toHaveBeenCalledWith("/results/validation.json", {
    encoding: "utf8",
    signal: undefined,
  });
});

test("skips result reading after a failed Job and rejects mismatched result IDs", async () => {
  const failed = input({ readResult: false });
  await expect(collectSmokeJobResult(failed)).resolves.toBeUndefined();
  expect(failed.readFile).not.toHaveBeenCalled();
  await expect(
    collectSmokeJobResult(input({ readFile: async () => '{"run_id":"other"}' })),
  ).rejects.toThrow("smoke result run ID does not match the request");
});

test("returns a message when the Job has no pod and skips empty log output", async () => {
  const noPod = input({ request: async () => ({ items: [] }), readResult: false });
  await expect(collectSmokeJobResult(noPod)).resolves.toBeUndefined();
  expect(noPod.log).toHaveBeenCalledWith(
    "[conductor] epel10 smoke Job smoke-job: smoke Job has no pod log",
  );
  const empty = input({
    request: jest.fn(async (url) =>
      url.includes("pods?") ? { items: [{ metadata: { name: "pod" } }] } : "",
    ),
    readResult: false,
  });
  await collectSmokeJobResult(empty);
  expect(empty.log).not.toHaveBeenCalled();
});

test("reads the validation result when log retrieval fails", async () => {
  const values = input({ request: jest.fn(async () => Promise.reject(new Error("logs denied"))) });
  await expect(collectSmokeJobResult(values)).resolves.toEqual({ run_id: "run-1" });
  expect(values.log).toHaveBeenCalledWith(
    "[conductor] epel10 smoke Job smoke-job log retrieval failed: logs denied",
  );
});

test("collects failed Job logs without the aborted run signal", async () => {
  const controller = new AbortController();
  controller.abort(new Error("lease lost"));
  const values = input({
    signal: controller.signal,
    readResult: false,
    request: jest.fn(async (url, options = {}) => {
      expect(options.signal).toBeUndefined();
      return url.includes("pods?") ? { items: [{ metadata: { name: "pod" } }] } : "failure log";
    }),
  });
  await expect(collectSmokeJobResult(values)).resolves.toBeUndefined();
  expect(values.log).toHaveBeenCalledWith("[conductor] epel10 smoke Job smoke-job: failure log");
});

test("preserves an aborted log request when the result is still required", async () => {
  const controller = new AbortController();
  controller.abort(new Error("lease lost"));
  await expect(
    collectSmokeJobResult(
      input({
        signal: controller.signal,
        request: jest.fn(async () => {
          throw new Error("aborted");
        }),
      }),
    ),
  ).rejects.toThrow("aborted");
});

test("returns lifecycle output from the Job", async () => {
  await expect(collectSmokeJobResult(input({ captureLogs: true }))).resolves.toBe("smoke output");
});
