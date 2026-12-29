import { test, expect, jest } from "@jest/globals";
import runKubernetesSmokeJob from "../../../src/conductor/kubernetes/run-smoke-job.mjs";
import createSmokeJobIdentity from "../../../src/conductor/kubernetes/smoke/job/identity.mjs";
import {
  lane,
  options,
  successRequest,
} from "../../../test-fixtures/conductor/kubernetes/smoke-job.mjs";
test("runs an isolated Job, reads its result, and logs output", async () => {
  const input = { ...options, request: successRequest() };
  await expect(runKubernetesSmokeJob(input)).resolves.toMatchObject({
    run_id: "run-1",
    checks: {},
  });
  expect(input.mkdir).toHaveBeenCalledWith(
    expect.stringContaining(
      "/state/smoke-results/run-1/epel10-stable/1234567890124/2/epel10/smoke-1/",
    ),
    { recursive: true },
  );
  expect(input.request).toHaveBeenCalledWith(
    expect.stringContaining("/apis/batch/v1/namespaces/smoke/jobs"),
    expect.objectContaining({ method: "POST", body: expect.objectContaining({ kind: "Job" }) }),
  );
  expect(input.log).toHaveBeenCalledWith(expect.stringContaining("smoke logs"));
});
test("resumes a matching Job after an uncertain create and rejects a conflicting Job", async () => {
  const name = createSmokeJobIdentity({
    runId: options.runId,
    lane,
    stage: "smoke-1",
    requestId: options.requestId,
    attempt: options.attempt,
    candidateDigest: options.candidateDigest,
  }).name;
  let reads = 0;
  const createError = Object.assign(new Error("create response was lost"), { status: 409 });
  const matching = {
    metadata: {
      labels: {
        "glusterfs.eliware.org/request-id": options.requestId,
        "glusterfs.eliware.org/lane": lane.id,
        "glusterfs.eliware.org/stage": "smoke-1",
        "glusterfs.eliware.org/attempt": String(options.attempt),
        "glusterfs.eliware.org/distribution": "epel10",
      },
      annotations: {
        "glusterfs.eliware.org/candidate-digest": options.candidateDigest,
        "glusterfs.eliware.org/source-commit": lane.sourceCommit,
        "glusterfs.eliware.org/run-id": options.runId,
        "glusterfs.eliware.org/request-id": options.requestId,
        "glusterfs.eliware.org/lane": lane.id,
        "glusterfs.eliware.org/stage": "smoke-1",
        "glusterfs.eliware.org/attempt": String(options.attempt),
        "glusterfs.eliware.org/distribution": "epel10",
        "glusterfs.eliware.org/identity-key": createSmokeJobIdentity({
          runId: options.runId,
          lane,
          stage: "smoke-1",
          requestId: options.requestId,
          attempt: options.attempt,
          candidateDigest: options.candidateDigest,
        }).key,
      },
    },
  };
  const resumed = {
    ...options,
    request: jest.fn(async (url, request = {}) => {
      if (request.method === "POST") throw createError;
      if (!request.method && url === `/apis/batch/v1/namespaces/smoke/jobs/${name}`) {
        reads += 1;
        return reads === 1 ? matching : { status: { succeeded: 1 } };
      }
      if (url.includes("/pods?labelSelector=")) return { items: [] };
      if (request.method === "DELETE") return null;
      return "logs";
    }),
  };
  await expect(runKubernetesSmokeJob(resumed)).resolves.toMatchObject({
    run_id: "run-1",
    checks: {},
  });
  expect(resumed.request).toHaveBeenCalledWith(
    expect.stringContaining(`/jobs/${name}`),
    expect.objectContaining({
      method: "DELETE",
      body: { apiVersion: "v1", kind: "DeleteOptions", propagationPolicy: "Background" },
    }),
  );
  const conflicting = {
    ...options,
    request: jest.fn(async (url, request = {}) => {
      if (request.method === "POST") throw createError;
      if (url.endsWith(`/jobs/${name}`)) return { metadata: { labels: {}, annotations: {} } };
      if (url.includes("/pods?labelSelector=")) return { items: [] };
      return "logs";
    }),
  };
  await expect(runKubernetesSmokeJob(conflicting)).rejects.toMatchObject({
    cause: expect.objectContaining({
      message: "existing smoke Job does not match the requested candidate",
    }),
  });
  expect(conflicting.request).not.toHaveBeenCalledWith(
    expect.stringContaining(`/jobs/${name}`),
    expect.objectContaining({ method: "DELETE" }),
  );
  const missing = {
    ...options,
    request: jest.fn(async (_url, request = {}) => {
      if (request.method === "POST") throw createError;
      const notFound = new Error("missing Job");
      notFound.status = 404;
      throw notFound;
    }),
  };
  await expect(runKubernetesSmokeJob(missing)).rejects.toMatchObject({
    cause: expect.objectContaining({ message: createError.message }),
  });
  expect(missing.request).not.toHaveBeenCalledWith(
    expect.stringContaining(`/jobs/${name}`),
    expect.objectContaining({ method: "DELETE" }),
  );
});
test("rejects missing configuration and invalid node selectors", async () => {
  await expect(runKubernetesSmokeJob({ ...options, environment: {} })).rejects.toThrow(
    "CONDUCTOR_SMOKE_NAMESPACE is required",
  );
  await expect(
    runKubernetesSmokeJob({
      ...options,
      environment: { ...options.environment, CONDUCTOR_SMOKE_NODE_SELECTOR: "[]" },
    }),
  ).rejects.toThrow("must be a JSON object");
  await expect(
    runKubernetesSmokeJob({
      ...options,
      environment: { ...options.environment, CONDUCTOR_SMOKE_NODE_SELECTOR: "invalid" },
    }),
  ).rejects.toThrow("must be a JSON object");
});
test("reports failed Jobs and still deletes the smoke Job", async () => {
  const input = {
    ...options,
    request: jest.fn(async (url, request = {}) => {
      if (request.method === "POST" || request.method === "DELETE") return null;
      if (url.includes("/jobs/")) return { status: { failed: 1 } };
      if (url.includes("/pods?labelSelector=")) return { items: [] };
      return "no pod logs";
    }),
  };
  await expect(runKubernetesSmokeJob(input)).rejects.toThrow("did not complete");
  expect(input.request).toHaveBeenCalledWith(
    expect.stringContaining("/jobs/"),
    expect.objectContaining({
      method: "DELETE",
      body: {
        apiVersion: "v1",
        kind: "DeleteOptions",
        propagationPolicy: "Background",
      },
    }),
  );
});
test("rejects mismatched results", async () => {
  const mismatch = {
    ...options,
    request: successRequest(),
    readFile: jest.fn(async () => JSON.stringify({ run_id: "wrong" })),
    rm: jest.fn().mockRejectedValue(new Error("cleanup denied")),
  };
  await expect(runKubernetesSmokeJob(mismatch)).rejects.toThrow("did not complete");
  expect(mismatch.rm.mock.calls[0][0]).toContain("/state/smoke-results/run-1/epel10-stable");
  expect(mismatch.rm.mock.calls[0][1]).toEqual({ recursive: true, force: true });
});
test("reports cleanup errors and preserves earlier Job failures", async () => {
  const failed = {
    ...options,
    request: jest.fn(async (_url, request = {}) => {
      if (request.method === "DELETE") throw new Error("delete denied");
      if (request.method === "POST") return null;
      if (_url.includes("pods?labelSelector=")) return { items: [] };
      if (_url.includes("/pods/") && _url.endsWith("/log")) return "no pod logs";
      return { status: { failed: 1 } };
    }),
  };
  await expect(runKubernetesSmokeJob(failed)).rejects.toThrow("did not complete");
  const cleanup = {
    ...options,
    request: jest.fn(async (_url, request = {}) => {
      if (request.method === "DELETE") throw new Error("delete denied");
      if (request.method === "POST") return null;
      return { status: { succeeded: 1 } };
    }),
  };
  await expect(runKubernetesSmokeJob(cleanup)).rejects.toMatchObject({
    cause: expect.objectContaining({ message: "could not delete the smoke Job" }),
  });
});
test("handles failed conditions, empty logs, and a timed out Job", async () => {
  const failedCondition = {
    ...options,
    request: jest.fn(async (_url, request = {}) => {
      if (request.method) return null;
      return { status: { conditions: [{ type: "Failed" }] } };
    }),
  };
  await expect(runKubernetesSmokeJob(failedCondition)).rejects.toThrow("did not complete");
  const emptyLogs = {
    ...options,
    request: jest.fn(async (url, request = {}) => {
      if (request.method) return null;
      if (url.includes("/pods?labelSelector=")) return { items: [{ metadata: { name: "pod" } }] };
      if (url.includes("/pods/pod/log")) return "";
      return { status: { succeeded: 1 } };
    }),
  };
  await expect(runKubernetesSmokeJob(emptyLogs)).resolves.toMatchObject({
    run_id: "run-1",
    checks: {},
  });
  const timedOut = {
    ...options,
    sleep: undefined,
    timeoutMs: 0,
    now: () => 0,
    log: undefined,
    request: jest.fn(async (url, request = {}) => {
      if (request.method) return null;
      if (url.includes("/pods?labelSelector=")) return { items: [{ metadata: { name: "pod" } }] };
      return "";
    }),
  };
  await expect(runKubernetesSmokeJob(timedOut)).rejects.toThrow("did not complete");
  const retrying = {
    ...options,
    request: jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ status: { succeeded: 1 } })
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce(""),
  };
  await expect(runKubernetesSmokeJob(retrying)).resolves.toMatchObject({
    run_id: "run-1",
    checks: {},
  });
  const noReason = {
    ...options,
    signal: { aborted: true, reason: null },
    log: jest.fn(),
    request: jest.fn(async (_url, request = {}) => (request.method ? null : { items: [] })),
  };
  await expect(runKubernetesSmokeJob(noReason)).rejects.toThrow("did not complete");
  const deb = {
    ...options,
    lane: { ...lane, format: "deb", distribution: "debian", suite: "bookworm" },
    readFile: jest.fn(async () =>
      JSON.stringify({
        run_id: options.runId,
        lane: lane.id,
        request_id: options.requestId,
        attempt: options.attempt,
        distribution: "debian",
        stage: "smoke-1",
        source_commit: lane.sourceCommit,
        candidate_digest: options.candidateDigest,
        checks: {},
      }),
    ),
    request: jest.fn(async (url, request = {}) => {
      if (request.method) return null;
      if (url.includes("/jobs/")) return { status: { succeeded: 1 } };
      if (url.includes("/pods?labelSelector=")) return { items: [] };
      return "";
    }),
  };
  await expect(runKubernetesSmokeJob(deb)).resolves.toMatchObject({ run_id: "run-1", checks: {} });
});
test("preserves the smoke Job after lease loss and aborts log requests", async () => {
  const controller = new AbortController();
  const request = jest.fn(async (url, options = {}) => {
    if (options.method) return null;
    if (url.includes("/jobs/")) {
      controller.abort(new Error("lease lost"));
      return { status: { succeeded: 1 } };
    }
    if (options.signal?.aborted) throw options.signal.reason;
    return { items: [{ metadata: { name: "smoke-pod" } }] };
  });
  const input = { ...options, signal: controller.signal, request };
  await expect(runKubernetesSmokeJob(input)).rejects.toThrow("did not complete");
  expect(request).toHaveBeenCalledWith(
    expect.stringContaining("/pods"),
    expect.objectContaining({ signal: expect.objectContaining({ aborted: true }) }),
  );
  expect(request.mock.calls.some(([, options]) => options.method === "DELETE")).toBe(false);
});
