import { expect, jest, test } from "@jest/globals";
import createGithubRequest from "../../../src/conductor/github/request.mjs";

const response = (status, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (name) => headers[name] || null },
});
const request = (fetchObject) => createGithubRequest({ token: "token", fetchObject });

test("authenticates API requests and strips credentials on trusted asset redirects", async () => {
  const fetchObject = jest
    .fn()
    .mockResolvedValueOnce(
      response(302, { location: "https://release-assets.githubusercontent.com/file" }),
    )
    .mockResolvedValueOnce(response(200));
  await request(fetchObject)("https://api.github.com/file", {});
  expect(fetchObject.mock.calls[0][1].headers.Authorization).toBe("Bearer token");
  expect(fetchObject.mock.calls[1][1].headers).toEqual({});
});

test("rejects invalid, unsafe, and body redirects", async () => {
  await expect(
    request(jest.fn(async () => response(302)))("https://api.github.com/file", {}),
  ).rejects.toThrow("invalid redirect");
  await expect(
    request(jest.fn(async () => response(302, { location: "http://assets.example/file" })))(
      "https://api.github.com/file",
      {},
    ),
  ).rejects.toThrow("HTTPS");
  await expect(
    request(jest.fn(async () => response(302, { location: "https://127.0.0.1/file" })))(
      "https://api.github.com/file",
      {},
    ),
  ).rejects.toThrow("untrusted host");
  await expect(
    request(jest.fn(async () => response(302, { location: "https://github.com/file" })))(
      "https://api.github.com/file",
      { method: "POST" },
    ),
  ).rejects.toThrow("cannot redirect outside the API");
});

test("reports HTTP status and GitHub request identity", async () => {
  await expect(
    request(jest.fn(async () => response(503, { "x-github-request-id": "req-1" })))(
      "https://api.github.com/file",
      {},
    ),
  ).rejects.toMatchObject({ status: 503, githubRequestId: "req-1" });
});

test("uses the default fetch implementation and API root", async () => {
  const originalFetch = globalThis.fetch;
  const fetchObject = jest.fn(async () => response(200));
  globalThis.fetch = fetchObject;
  try {
    await createGithubRequest({ token: "token" })("https://api.github.com/file");
    expect(fetchObject).toHaveBeenCalledWith("https://api.github.com/file", expect.any(Object));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
