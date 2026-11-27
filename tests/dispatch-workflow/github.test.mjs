import { expect, jest, test } from "@jest/globals";
import createWorkflowGithubClient from "../../src/dispatch-workflow/github.mjs";

jest.useFakeTimers();
jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
jest.spyOn(console, "error").mockImplementation(() => {});

const setup = (run, overrides = {}) =>
  createWorkflowGithubClient({
    dispatchedAt: Date.now(),
    dispatchId: "dispatch-1",
    ghAttempts: 2,
    ghBackoffMs: 0,
    ghPath: "gh",
    listArgs: ["run", "list"],
    repoRoot: "/repo",
    run,
    sleep: jest.fn(async () => {}),
    workflow: "build.yml",
    ...overrides,
  });

test("GitHub client retries transient errors and finds the matching run", async () => {
  const run = jest
    .fn()
    .mockRejectedValueOnce(new Error("network"))
    .mockResolvedValueOnce({ stdout: "ok" })
    .mockResolvedValueOnce({
      stdout: JSON.stringify([
        {
          databaseId: 9,
          createdAt: new Date().toISOString(),
          event: "workflow_dispatch",
          displayTitle: "dispatch-1",
        },
      ]),
    });
  const client = setup(run);
  await expect(client.runGh([], "dispatch")).resolves.toEqual({ stdout: "ok" });
  await expect(client.findRun()).resolves.toMatchObject({ databaseId: 9 });
});

test("GitHub client rejects permanent and exhausted requests", async () => {
  const permanent = setup(
    jest.fn(async () => {
      throw new Error("HTTP 404 workflow not found");
    }),
  );
  await expect(permanent.runGh([], "dispatch")).rejects.toMatchObject({
    code: "GITHUB_PERMANENT_ERROR",
  });
  const transient = setup(
    jest.fn(async () => {
      throw new Error("network");
    }),
  );
  await expect(transient.runGh([], "dispatch")).rejects.toMatchObject({
    code: "GITHUB_RETRY_EXHAUSTED",
  });
});

test("GitHub client returns no run when the dispatch ID does not match", async () => {
  const client = setup(jest.fn(async () => ({ stdout: JSON.stringify([]) })));
  await expect(client.findRun()).resolves.toBeUndefined();
});

test("finds dispatch IDs in run names after filtering stale and non-dispatch runs", async () => {
  const run = jest.fn(async () => ({
    stdout: JSON.stringify([
      {
        createdAt: new Date(Date.now() - 60000).toISOString(),
        event: "workflow_dispatch",
        name: "dispatch-1 stale",
      },
      {
        createdAt: new Date().toISOString(),
        event: "push",
        name: "dispatch-1 push",
      },
      {
        createdAt: new Date().toISOString(),
        event: "workflow_dispatch",
        name: "dispatch-1 current",
      },
      {
        createdAt: new Date(Date.now() + 1000).toISOString(),
        event: "workflow_dispatch",
        name: "another run",
      },
    ]),
  }));
  await expect(setup(run).findRun()).resolves.toMatchObject({ name: "dispatch-1 current" });
});
