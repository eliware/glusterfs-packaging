import { test, expect, jest } from "@jest/globals";
import readSmokeJobLogs from "../../../src/conductor/kubernetes/read-smoke-job-logs.mjs";

test("reads logs from the smoke Job pod", async () => {
  const request = jest
    .fn()
    .mockResolvedValueOnce({ items: [{ metadata: { name: "smoke-pod" } }] })
    .mockResolvedValueOnce("log output");
  await expect(readSmokeJobLogs({ request, namespace: "smoke", name: "job" })).resolves.toBe(
    "log output",
  );
  expect(request).toHaveBeenNthCalledWith(
    2,
    "/api/v1/namespaces/smoke/pods/smoke-pod/log?container=smoke",
    { signal: undefined },
  );
});

test("returns a clear result when the Job has no pod", async () => {
  const request = jest.fn(async () => ({ items: [] }));
  await expect(readSmokeJobLogs({ request, namespace: "smoke", name: "job" })).resolves.toBe(
    "smoke Job has no pod log",
  );
});

test("encodes the namespace in each API path", async () => {
  const request = jest
    .fn()
    .mockResolvedValueOnce({ items: [{ metadata: { name: "smoke-pod" } }] })
    .mockResolvedValueOnce("log output");
  await readSmokeJobLogs({ request, namespace: "smoke/team", name: "job" });
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    "/api/v1/namespaces/smoke%2Fteam/pods?labelSelector=job-name%3Djob",
    "/api/v1/namespaces/smoke%2Fteam/pods/smoke-pod/log?container=smoke",
  ]);
});
