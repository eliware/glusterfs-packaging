import { expect, jest, test } from "@jest/globals";
import createRunWait from "../../../src/conductor/github/run-wait.mjs";

const revision = "a".repeat(40);
const completedRun = (overrides = {}) => ({
  id: 123,
  display_title: "Build RPM package candidate request-1",
  head_sha: revision,
  status: "completed",
  conclusion: "success",
  ...overrides,
});
const response = (payload) => ({ json: async () => payload });
const setup = (request, sleep = async () => {}) =>
  createRunWait({ request, sleep, repository: "eliware/repo", api: "https://api.github.com" });

test("finds the matching workflow run and rejects stale or failed runs", async () => {
  const request = jest
    .fn()
    .mockResolvedValueOnce(
      response({ workflow_runs: [{ display_title: "other" }, { display_title: undefined }] }),
    )
    .mockResolvedValueOnce(response({ workflow_runs: [completedRun({ status: "in_progress" })] }))
    .mockResolvedValueOnce(response({ workflow_runs: [completedRun()] }));
  await expect(
    setup(request)({
      workflow: "rpm-package-build.yml",
      requestId: "request-1",
      workflowRevision: revision,
    }),
  ).resolves.toMatchObject({ id: 123 });
  await expect(
    setup(
      jest.fn(async () =>
        response({ workflow_runs: [completedRun({ head_sha: "b".repeat(40) })] }),
      ),
    )({
      workflow: "rpm-package-build.yml",
      requestId: "request-1",
      workflowRevision: revision,
    }),
  ).rejects.toThrow("unexpected workflow revision");
  await expect(
    setup(
      jest.fn(async () => response({ workflow_runs: [completedRun({ conclusion: "failure" })] })),
    )({
      workflow: "rpm-package-build.yml",
      requestId: "request-1",
      workflowRevision: revision,
    }),
  ).rejects.toThrow("completed with failure");
  await expect(
    setup(jest.fn(async () => response({ workflow_runs: [completedRun({ conclusion: null })] })))({
      workflow: "rpm-package-build.yml",
      requestId: "request-1",
      workflowRevision: revision,
    }),
  ).rejects.toThrow("no conclusion");
});

test("matches the full request ID and searches later workflow run pages", async () => {
  const firstPage = Array.from({ length: 99 }, (_, index) =>
    completedRun({ id: index, display_title: `Build RPM package candidate unrelated-${index}` }),
  );
  firstPage.unshift(
    completedRun({ id: 999, display_title: "Build RPM package candidate request-10" }),
  );
  const request = jest
    .fn()
    .mockResolvedValueOnce(response({ workflow_runs: firstPage }))
    .mockResolvedValueOnce(response({ workflow_runs: [completedRun({ id: 123 })] }));
  await expect(
    setup(request)({
      workflow: "rpm-package-build.yml",
      requestId: "request-1",
      workflowRevision: revision,
    }),
  ).resolves.toMatchObject({ id: 123 });
  expect(request).toHaveBeenNthCalledWith(1, expect.stringContaining("per_page=100&page=1"), {
    signal: undefined,
  });
  expect(request).toHaveBeenNthCalledWith(2, expect.stringContaining("per_page=100&page=2"), {
    signal: undefined,
  });
});

test("rejects workflow files outside the package build set", async () => {
  await expect(
    setup(jest.fn())({
      workflow: "unknown.yml",
      requestId: "request-1",
      workflowRevision: revision,
    }),
  ).rejects.toThrow("unsupported package workflow");
});

test("cancels an active run when the conductor signal aborts", async () => {
  const controller = new AbortController();
  const request = jest
    .fn()
    .mockResolvedValueOnce(response({ workflow_runs: [completedRun({ status: "in_progress" })] }))
    .mockRejectedValueOnce(new Error("cancel denied"));
  const wait = setup(request, async () => controller.abort(new Error("lease lost")));
  await expect(
    wait({
      workflow: "rpm-package-build.yml",
      requestId: "request-1",
      workflowRevision: revision,
      signal: controller.signal,
    }),
  ).rejects.toThrow("lease lost");
  expect(request).toHaveBeenCalledWith(
    "https://api.github.com/repos/eliware/repo/actions/runs/123/cancel",
    { method: "POST" },
  );
  const noReason = {
    aborted: true,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  };
  await expect(
    wait({
      workflow: "rpm-package-build.yml",
      requestId: "request-1",
      workflowRevision: revision,
      signal: noReason,
    }),
  ).rejects.toThrow("GitHub Actions wait was cancelled");
});

test("times out when no matching run appears and removes abort listeners", async () => {
  const signal = { aborted: false, addEventListener: jest.fn(), removeEventListener: jest.fn() };
  await expect(
    setup(jest.fn(async () => response({ workflow_runs: [] })))({
      workflow: "rpm-package-build.yml",
      requestId: "missing",
      workflowRevision: revision,
      timeoutMs: 0,
      signal,
    }),
  ).rejects.toThrow("timed out");
  expect(signal.removeEventListener).toHaveBeenCalledTimes(1);
  const now = jest
    .spyOn(Date, "now")
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(0)
    .mockReturnValue(2);
  await expect(
    setup(jest.fn(async () => response({})))({
      workflow: "rpm-package-build.yml",
      requestId: "missing",
      workflowRevision: revision,
      timeoutMs: 1,
    }),
  ).rejects.toThrow("timed out");
  now.mockRestore();
});

test("uses the default polling delay", async () => {
  const originalTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (callback) => {
    callback();
    return 1;
  };
  try {
    const sleep = jest.fn(async () => {});
    const request = jest
      .fn()
      .mockResolvedValueOnce(response({ workflow_runs: [] }))
      .mockResolvedValueOnce(response({ workflow_runs: [completedRun()] }));
    await expect(
      setup(
        request,
        sleep,
      )({ workflow: "rpm-package-build.yml", requestId: "request-1", workflowRevision: revision }),
    ).resolves.toMatchObject({ id: 123 });
    expect(sleep).toHaveBeenCalledWith(2000);
    const defaultRequest = jest
      .fn()
      .mockResolvedValueOnce(response({ workflow_runs: [] }))
      .mockResolvedValueOnce(response({ workflow_runs: [completedRun()] }));
    await expect(
      createRunWait({
        request: defaultRequest,
        repository: "eliware/repo",
        api: "https://api.github.com",
      })({ workflow: "rpm-package-build.yml", requestId: "request-1", workflowRevision: revision }),
    ).resolves.toMatchObject({ id: 123 });
  } finally {
    globalThis.setTimeout = originalTimeout;
  }
});

test("checks the timeout while walking full run pages", async () => {
  const now = jest
    .spyOn(Date, "now")
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(0)
    .mockReturnValue(5);
  try {
    await expect(
      setup(jest.fn(async () => response({ workflow_runs: Array(100).fill({}) })))({
        workflow: "rpm-package-build.yml",
        requestId: "missing",
        workflowRevision: revision,
        timeoutMs: 1,
      }),
    ).rejects.toThrow("timed out");
  } finally {
    now.mockRestore();
  }
});

test("checks cancellation while traversing paginated runs", async () => {
  const controller = new AbortController();
  const request = jest.fn(async () => {
    controller.abort(new Error("lease lost"));
    return response({ workflow_runs: Array(100).fill({}) });
  });
  await expect(
    setup(request)({
      workflow: "rpm-package-build.yml",
      requestId: "missing",
      workflowRevision: revision,
      signal: controller.signal,
    }),
  ).rejects.toThrow("lease lost");
  expect(request).toHaveBeenCalledTimes(1);
});

test("handles paginated responses without a workflow run list", async () => {
  const request = jest
    .fn()
    .mockResolvedValueOnce(response({ workflow_runs: Array(100).fill({}) }))
    .mockResolvedValueOnce(response({}));
  await expect(
    setup(request)({
      workflow: "rpm-package-build.yml",
      requestId: "missing",
      workflowRevision: revision,
      timeoutMs: 0,
    }),
  ).rejects.toThrow("timed out");
});

test("handles cancellation without a reason inside the page loop", async () => {
  const signal = { aborted: false, addEventListener: jest.fn(), removeEventListener: jest.fn() };
  const request = jest.fn(async () => {
    signal.aborted = true;
    return response({ workflow_runs: Array(100).fill({}) });
  });
  await expect(
    setup(request, async () => {})({
      workflow: "rpm-package-build.yml",
      requestId: "missing",
      workflowRevision: revision,
      signal,
    }),
  ).rejects.toThrow("GitHub Actions wait was cancelled");
});

test("handles a page response without a workflow_runs field", async () => {
  const controller = new AbortController();
  await expect(
    setup(
      jest.fn(async () => response({})),
      async () => controller.abort(new Error("done")),
    )({
      workflow: "rpm-package-build.yml",
      requestId: "missing",
      workflowRevision: revision,
      signal: controller.signal,
    }),
  ).rejects.toThrow("done");
});
