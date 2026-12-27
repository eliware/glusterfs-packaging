import { test, expect, jest } from "@jest/globals";
import runKubernetesSmokeJob from "../../../src/conductor/kubernetes/run-smoke-job.mjs";
import createSmokeJobIdentity from "../../../src/conductor/kubernetes/smoke/job-identity.mjs";

const lane = {
  id: "epel10-stable",
  format: "rpm",
  distribution: "epel10",
  sourceCommit: "a".repeat(40),
};
const environment = {
  CONDUCTOR_SMOKE_NAMESPACE: "smoke",
  CONDUCTOR_SMOKE_PVC: "packaging",
  CONDUCTOR_WORKSPACE_PVC_SUBPATH: "staging/workspaces",
  CONDUCTOR_SMOKE_RESULT_PVC_SUBPATH: "staging/results",
  CONDUCTOR_SMOKE_NODE_SELECTOR: '{"eliware.org/pool":"disposable"}',
};
const options = {
  request: jest.fn(),
  environment,
  lane,
  runId: "run-1",
  requestId: "12345678-1234-1234-1234-123456789abc",
  candidateDigest: `sha256:${"b".repeat(64)}`,
  candidateDir: "/work/run-1/candidate",
  workspaceRoot: "/work",
  smokeResultRoot: "/state/smoke-results",
  image: `ghcr.io/eliware/builder@sha256:${"c".repeat(64)}`,
  readFile: jest.fn(async () => JSON.stringify({ run_id: "run-1", checks: {} })),
  mkdir: jest.fn(async () => {}),
  sleep: jest.fn(async () => {}),
  log: jest.fn(),
};
function successRequest() {
  return jest.fn(async (url, request = {}) => {
    if (request.method === "POST") return {};
    if (request.method === "DELETE") return null;
    if (url.includes("/jobs/gluster-smoke-run-1-epel10-stable-smoke-1-12345678-"))
      return { status: { succeeded: 1 } };
    if (url.includes("/pods?labelSelector="))
      return { items: [{ metadata: { name: "smoke-pod" } }] };
    if (url.includes("/pods/smoke-pod/log")) return "smoke logs";
    throw new Error(`unexpected request ${url}`);
  });
}

test("runs an isolated Job, reads its result, logs output, and deletes it", async () => {
  const input = { ...options, request: successRequest() };
  await expect(runKubernetesSmokeJob(input)).resolves.toEqual({ run_id: "run-1", checks: {} });
  expect(input.mkdir).toHaveBeenCalledWith(
    "/state/smoke-results/run-1/epel10-stable/12345678-1234-1234-1234-123456789abc-smoke-1",
    { recursive: true },
  );
  expect(input.request).toHaveBeenCalledWith(
    expect.stringContaining("/apis/batch/v1/namespaces/smoke/jobs"),
    expect.objectContaining({ method: "POST", body: expect.objectContaining({ kind: "Job" }) }),
  );
  expect(input.request).toHaveBeenCalledWith(expect.stringContaining("/jobs/"), {
    method: "DELETE",
    body: {
      apiVersion: "v1",
      kind: "DeleteOptions",
      propagationPolicy: "Background",
    },
  });
  expect(input.log).toHaveBeenCalledWith(expect.stringContaining("smoke logs"));
});
test("resumes a matching Job after an uncertain create and rejects a conflicting Job", async () => {
  const name = createSmokeJobIdentity({
    runId: options.runId,
    lane,
    stage: "smoke-1",
    requestId: options.requestId,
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
      },
      annotations: {
        "glusterfs.eliware.org/candidate-digest": options.candidateDigest,
        "glusterfs.eliware.org/source-commit": lane.sourceCommit,
        "glusterfs.eliware.org/run-id": options.runId,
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
  await expect(runKubernetesSmokeJob(resumed)).resolves.toEqual({ run_id: "run-1", checks: {} });
  expect(resumed.request).toHaveBeenCalledWith(expect.stringContaining(`/jobs/${name}`), {
    method: "DELETE",
    body: { apiVersion: "v1", kind: "DeleteOptions", propagationPolicy: "Background" },
  });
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
      environment: { ...environment, CONDUCTOR_SMOKE_NODE_SELECTOR: "[]" },
    }),
  ).rejects.toThrow("must be a JSON object");
  await expect(
    runKubernetesSmokeJob({
      ...options,
      environment: { ...environment, CONDUCTOR_SMOKE_NODE_SELECTOR: "invalid" },
    }),
  ).rejects.toThrow("must be a JSON object");
});

test("reports failed Jobs and still deletes the privileged Job", async () => {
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
  expect(input.request).toHaveBeenCalledWith(expect.stringContaining("/jobs/"), {
    method: "DELETE",
    body: {
      apiVersion: "v1",
      kind: "DeleteOptions",
      propagationPolicy: "Background",
    },
  });
});
test("rejects mismatched results and reports cleanup failures", async () => {
  const mismatch = {
    ...options,
    request: successRequest(),
    readFile: jest.fn(async () => JSON.stringify({ run_id: "wrong" })),
  };
  await expect(runKubernetesSmokeJob(mismatch)).rejects.toThrow("did not complete");
  const cleanupFailure = {
    ...options,
    request: jest.fn(async (url, request = {}) => {
      if (request.method === "POST") return null;
      if (request.method === "DELETE") throw new Error("denied");
      return { status: { succeeded: 1 } };
    }),
  };
  await expect(runKubernetesSmokeJob(cleanupFailure)).rejects.toMatchObject({
    cause: expect.objectContaining({ message: "could not delete the privileged smoke Job" }),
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
  await expect(runKubernetesSmokeJob(emptyLogs)).resolves.toEqual({ run_id: "run-1", checks: {} });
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
  await expect(runKubernetesSmokeJob(retrying)).resolves.toEqual({ run_id: "run-1", checks: {} });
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
    request: jest.fn(async (url, request = {}) => {
      if (request.method) return null;
      if (url.includes("/jobs/")) return { status: { succeeded: 1 } };
      if (url.includes("/pods?labelSelector=")) return { items: [] };
      return "";
    }),
  };
  await expect(runKubernetesSmokeJob(deb)).resolves.toEqual({ run_id: "run-1", checks: {} });
});
test("cancels polling and removes the Job without reusing the aborted signal", async () => {
  const controller = new AbortController();
  controller.abort(new Error("lease lost"));
  const input = {
    ...options,
    signal: controller.signal,
    request: jest.fn(async (_url, request = {}) => (request.method ? null : { items: [] })),
  };
  await expect(runKubernetesSmokeJob(input)).rejects.toThrow("did not complete");
  expect(input.request).toHaveBeenCalledWith(expect.stringContaining("/jobs/"), {
    method: "DELETE",
    body: {
      apiVersion: "v1",
      kind: "DeleteOptions",
      propagationPolicy: "Background",
    },
  });
});
test("does not read smoke results after lease loss and aborts log requests", async () => {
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
  expect(request).toHaveBeenCalledWith(expect.stringContaining("/pods"), {
    signal: controller.signal,
  });
});
