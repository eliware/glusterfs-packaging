import { test, expect, jest } from "@jest/globals";
import createActionsClient from "../../../src/conductor/github/actions-client.mjs";

const workflowRevision = "a".repeat(40);
const jsonResponse = (payload, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => payload,
});
const setup = (fetchObject) =>
  createActionsClient({
    token: "test-token",
    repository: "eliware/glusterfs-packaging",
    fetchObject,
    sleep: async () => {},
  });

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
    expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ Authorization: "Bearer test-token" }),
    }),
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

test("marks a GitHub 422 dispatch response as a definitive rejection", async () => {
  const client = setup(
    jest.fn(async () => ({
      ...jsonResponse({}, 422),
      headers: { get: (name) => (name === "x-github-request-id" ? "request-id" : null) },
    })),
  );
  await expect(
    client.dispatch({
      workflow: "rpm-package-build.yml",
      ref: "main",
      inputs: { request_id: "request-1", workflow_revision: workflowRevision },
    }),
  ).rejects.toMatchObject({ status: 422, definitivelyRejected: true });
});

test("keeps a 422 without GitHub request identity ambiguous", async () => {
  const client = setup(jest.fn(async () => jsonResponse({}, 422)));
  await expect(
    client.dispatch({
      workflow: "rpm-package-build.yml",
      ref: "main",
      inputs: { request_id: "request-1", workflow_revision: workflowRevision },
    }),
  ).rejects.toMatchObject({ status: 422 });
});

test("leaves other dispatch failures without a definitive rejection marker", async () => {
  const client = setup(jest.fn(async () => jsonResponse({}, 503)));
  await expect(
    client.dispatch({
      workflow: "rpm-package-build.yml",
      ref: "main",
      inputs: { request_id: "request-1", workflow_revision: workflowRevision },
    }),
  ).rejects.toMatchObject({ status: 503 });
});

test("does not send the GitHub token to an artifact redirect origin", async () => {
  const fetchObject = jest
    .fn()
    .mockResolvedValueOnce({
      ok: false,
      status: 302,
      headers: {
        get: (name) =>
          name === "location" ? "https://release-assets.githubusercontent.com/file.zip" : null,
      },
    })
    .mockResolvedValueOnce(jsonResponse({ sha: workflowRevision }));
  const client = setup(fetchObject);
  await expect(client.resolveWorkflowRevision("main")).resolves.toBe(workflowRevision);
  expect(fetchObject.mock.calls[0][1].headers.Authorization).toBe("Bearer test-token");
  expect(fetchObject.mock.calls[1][1].headers).toEqual({});
});

test("rejects redirects without locations and excessive redirect chains", async () => {
  const missingLocation = setup(
    jest.fn(async () => ({ ok: false, status: 302, headers: { get: () => null } })),
  );
  await expect(missingLocation.resolveWorkflowRevision("main")).rejects.toThrow("invalid redirect");
  const redirectLoop = setup(
    jest.fn(async () => ({
      ok: false,
      status: 302,
      headers: { get: () => "https://api.github.com/next" },
    })),
  );
  await expect(redirectLoop.resolveWorkflowRevision("main")).rejects.toThrow("invalid redirect");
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
  const failed = setup(jest.fn(async () => jsonResponse({}, 403)));
  await expect(failed.resolveWorkflowRevision("main")).rejects.toThrow("HTTP 403");
});

test("restores API authorization after a redirect returns to GitHub", async () => {
  const fetchObject = jest
    .fn()
    .mockResolvedValueOnce({
      ok: false,
      status: 302,
      headers: {
        get: (name) =>
          name === "location" ? "https://release-assets.githubusercontent.com/file" : null,
      },
    })
    .mockResolvedValueOnce({
      ok: false,
      status: 302,
      headers: { get: (name) => (name === "location" ? "https://api.github.com/final" : null) },
    })
    .mockResolvedValueOnce(jsonResponse({ sha: workflowRevision }));
  await expect(setup(fetchObject).resolveWorkflowRevision("main")).resolves.toBe(workflowRevision);
  expect(fetchObject.mock.calls.map(([, options]) => options.headers.Authorization)).toEqual([
    "Bearer test-token",
    undefined,
    "Bearer test-token",
  ]);
});

test("rejects cross-origin redirects to untrusted HTTPS hosts", async () => {
  const fetchObject = jest.fn(async () => ({
    ok: false,
    status: 302,
    headers: { get: (name) => (name === "location" ? "https://127.0.0.1/private" : null) },
  }));
  await expect(setup(fetchObject).resolveWorkflowRevision("main")).rejects.toThrow(
    "untrusted host",
  );
  expect(fetchObject).toHaveBeenCalledTimes(1);
});

test("rejects redirects that downgrade to HTTP", async () => {
  const fetchObject = jest.fn(async () => ({
    ok: false,
    status: 302,
    headers: { get: (name) => (name === "location" ? "http://assets.example/file.zip" : null) },
  }));
  await expect(setup(fetchObject).resolveWorkflowRevision("main")).rejects.toThrow(
    "redirects must use HTTPS",
  );
  expect(fetchObject).toHaveBeenCalledTimes(1);
});

test("rejects a cross-origin redirect for a workflow dispatch body", async () => {
  const fetchObject = jest.fn(async () => ({
    ok: false,
    status: 302,
    headers: {
      get: (name) =>
        name === "location" ? "https://release-assets.githubusercontent.com/dispatch" : null,
    },
  }));
  await expect(
    setup(fetchObject).dispatch({
      workflow: "rpm-package-build.yml",
      ref: "main",
      inputs: { request_id: "request-1", workflow_revision: workflowRevision },
    }),
  ).rejects.toThrow("cannot redirect outside the API");
  expect(fetchObject).toHaveBeenCalledTimes(1);
});
