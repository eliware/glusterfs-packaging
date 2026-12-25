import { test, expect, jest } from "@jest/globals";
import createActionsClient from "../../../src/conductor/github/actions-client.mjs";

const workflowRevision = "a".repeat(40);
const run = (overrides = {}) => ({
  id: 123,
  display_title: "Package request-1",
  head_sha: workflowRevision,
  status: "completed",
  conclusion: "success",
  ...overrides,
});
const jsonResponse = (payload, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => payload,
});
function setup(fetchObject) {
  return createActionsClient({
    token: "test-token",
    repository: "eliware/glusterfs-packaging",
    fetchObject,
    sleep: async () => {},
  });
}

test("validates the API credentials and repository", () => {
  expect(() =>
    createActionsClient({ token: "test-token", repository: "eliware/glusterfs-packaging" }),
  ).not.toThrow();
  expect(() => createActionsClient({ token: "", repository: "eliware/repo" })).toThrow(
    "CONDUCTOR_GITHUB_TOKEN is required",
  );
  expect(() => createActionsClient({ token: "token", repository: "bad" })).toThrow(
    "owner/name format",
  );
  expect(() => createActionsClient({ token: "token" })).toThrow("owner/name format");
});

test("dispatches a trusted request with a full workflow revision", async () => {
  const fetchObject = jest.fn(async () => ({ ok: true, status: 204 }));
  const client = setup(fetchObject);
  await client.dispatch({
    workflow: "rpm-package-build.yml",
    ref: "main",
    inputs: { request_id: "request-1", workflow_revision: workflowRevision },
  });
  expect(fetchObject).toHaveBeenCalledWith(
    "https://api.github.com/repos/eliware/glusterfs-packaging/actions/workflows/rpm-package-build.yml/dispatches",
    expect.objectContaining({ method: "POST" }),
  );
  await expect(
    client.dispatch({
      workflow: "rpm.yml",
      ref: "main",
      inputs: { request_id: "request-1", workflow_revision: "short" },
    }),
  ).rejects.toThrow("full commit SHA");
  await expect(
    client.dispatch({ workflow: "rpm.yml", ref: "main", inputs: { request_id: "request-1" } }),
  ).rejects.toThrow("full commit SHA");
  await expect(
    client.dispatch({
      workflow: "rpm.yml",
      ref: "main",
      inputs: { workflow_revision: workflowRevision },
    }),
  ).rejects.toThrow("request_id is required");
});

test("resolves a protected workflow ref to one full commit SHA", async () => {
  const fetchObject = jest.fn(async () => jsonResponse({ sha: workflowRevision }));
  const client = setup(fetchObject);
  await expect(client.resolveWorkflowRevision("main")).resolves.toBe(workflowRevision);
  await expect(client.resolveWorkflowRevision("")).rejects.toThrow("workflow ref is required");
  const invalid = setup(jest.fn(async () => jsonResponse({ sha: "short" })));
  await expect(invalid.resolveWorkflowRevision("main")).rejects.toThrow(
    "invalid workflow revision",
  );
  const missing = setup(jest.fn(async () => jsonResponse({})));
  await expect(missing.resolveWorkflowRevision("main")).rejects.toThrow(
    "invalid workflow revision",
  );
});

test("finds the exact successful run and rejects stale or failed runs", async () => {
  const fetchObject = jest
    .fn()
    .mockResolvedValueOnce(jsonResponse({ workflow_runs: [run({ display_title: undefined })] }))
    .mockResolvedValueOnce(jsonResponse({ workflow_runs: [run({ status: "in_progress" })] }))
    .mockResolvedValueOnce(jsonResponse({ workflow_runs: [run()] }));
  const client = setup(fetchObject);
  await expect(
    client.waitForRun({ workflow: "rpm.yml", requestId: "request-1", workflowRevision }),
  ).resolves.toMatchObject({ id: 123 });
  const stale = setup(
    jest.fn(async () => jsonResponse({ workflow_runs: [run({ head_sha: "b".repeat(40) })] })),
  );
  await expect(
    stale.waitForRun({ workflow: "rpm.yml", requestId: "request-1", workflowRevision }),
  ).rejects.toThrow("unexpected workflow revision");
  const failed = setup(
    jest.fn(async () => jsonResponse({ workflow_runs: [run({ conclusion: "failure" })] })),
  );
  await expect(
    failed.waitForRun({ workflow: "rpm.yml", requestId: "request-1", workflowRevision }),
  ).rejects.toThrow("completed with failure");
  const noConclusion = setup(
    jest.fn(async () => jsonResponse({ workflow_runs: [run({ conclusion: null })] })),
  );
  await expect(
    noConclusion.waitForRun({ workflow: "rpm.yml", requestId: "request-1", workflowRevision }),
  ).rejects.toThrow("no conclusion");
});

test("cancels an active run when the conductor signal aborts", async () => {
  const controller = new AbortController();
  const fetchObject = jest
    .fn()
    .mockResolvedValueOnce(jsonResponse({ workflow_runs: [run({ status: "in_progress" })] }))
    .mockRejectedValueOnce(new Error("cancel denied"));
  const client = createActionsClient({
    token: "test-token",
    repository: "eliware/glusterfs-packaging",
    fetchObject,
    sleep: async () => controller.abort(new Error("lease lost")),
  });
  await expect(
    client.waitForRun({
      workflow: "rpm.yml",
      requestId: "request-1",
      workflowRevision,
      signal: controller.signal,
    }),
  ).rejects.toThrow("lease lost");
  expect(fetchObject).toHaveBeenCalledWith(
    "https://api.github.com/repos/eliware/glusterfs-packaging/actions/runs/123/cancel",
    expect.objectContaining({ method: "POST" }),
  );
  const signalWithoutReason = {
    aborted: true,
    reason: null,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  };
  await expect(
    client.waitForRun({
      workflow: "rpm.yml",
      requestId: "request-1",
      workflowRevision,
      signal: signalWithoutReason,
    }),
  ).rejects.toThrow("GitHub Actions wait was cancelled");
});

test("times out when no matching run appears and reports API errors", async () => {
  const client = setup(jest.fn(async () => jsonResponse({ workflow_runs: [] })));
  await expect(
    client.waitForRun({
      workflow: "rpm.yml",
      requestId: "missing",
      workflowRevision,
      timeoutMs: 0,
    }),
  ).rejects.toThrow("timed out");
  const failing = setup(jest.fn(async () => jsonResponse({}, 403)));
  await expect(
    failing.waitForRun({ workflow: "rpm.yml", requestId: "request-1", workflowRevision }),
  ).rejects.toThrow("HTTP 403");
  const malformedPayload = setup(jest.fn(async () => jsonResponse({})));
  const now = jest
    .spyOn(Date, "now")
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(0)
    .mockReturnValue(2);
  await expect(
    malformedPayload.waitForRun({
      workflow: "rpm.yml",
      requestId: "missing",
      workflowRevision,
      timeoutMs: 1,
    }),
  ).rejects.toThrow("timed out");
  now.mockRestore();
});

test("downloads one unexpired artifact from the matching run", async () => {
  const zip = Buffer.from("zip-bytes");
  const fetchObject = jest
    .fn()
    .mockResolvedValueOnce(
      jsonResponse({
        artifacts: [
          { name: "package-request-1", expired: true, archive_download_url: "https://example/old" },
          {
            name: "package-request-1",
            expired: false,
            id: 456,
            archive_download_url:
              "https://api.github.com/repos/eliware/glusterfs-packaging/actions/artifacts/456/zip",
          },
        ],
      }),
    )
    .mockResolvedValueOnce({ ok: true, status: 200, arrayBuffer: async () => zip });
  const client = setup(fetchObject);
  await expect(
    client.downloadArtifact({ runId: 123, name: "package-request-1" }),
  ).resolves.toMatchObject({
    bytes: zip,
    artifact: { expired: false },
  });
  const ambiguous = setup(
    jest.fn(async () =>
      jsonResponse({
        artifacts: [
          { name: "candidate", expired: false },
          { name: "candidate", expired: false },
        ],
      }),
    ),
  );
  await expect(ambiguous.downloadArtifact({ runId: 123, name: "candidate" })).rejects.toThrow(
    "missing or ambiguous",
  );
  const absent = setup(jest.fn(async () => jsonResponse({})));
  await expect(absent.downloadArtifact({ runId: 123, name: "candidate" })).rejects.toThrow(
    "missing or ambiguous",
  );
  const unexpectedOrigin = setup(
    jest.fn(async () =>
      jsonResponse({
        artifacts: [
          {
            id: 456,
            name: "candidate",
            expired: false,
            archive_download_url: "https://attacker.example/archive.zip",
          },
        ],
      }),
    ),
  );
  await expect(
    unexpectedOrigin.downloadArtifact({ runId: 123, name: "candidate" }),
  ).rejects.toThrow("unexpected artifact archive URL");
});

test("uses the default polling delay", async () => {
  const originalTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (callback) => {
    callback();
    return 1;
  };
  try {
    const fetchObject = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse({ workflow_runs: [] }))
      .mockResolvedValueOnce(jsonResponse({ workflow_runs: [run()] }));
    const client = createActionsClient({
      token: "test-token",
      repository: "eliware/glusterfs-packaging",
      fetchObject,
    });
    await expect(
      client.waitForRun({ workflow: "rpm.yml", requestId: "request-1", workflowRevision }),
    ).resolves.toMatchObject({ id: 123 });
  } finally {
    globalThis.setTimeout = originalTimeout;
  }
});
