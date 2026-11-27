import { jest, test, expect } from "@jest/globals";
import checkGitHubRateLimit, { GitHubRateLimitError } from "../src/github-quota.mjs";
const response = (status, body, headers = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: new Map(Object.entries(headers)),
  json: async () => body,
});
test("reads the authenticated GitHub core quota", async () => {
  const fetchMock = jest.fn().mockResolvedValue(
    response(200, {
      resources: {
        core: {
          limit: 5000,
          remaining: 4999,
          reset: 2000000000,
        },
      },
    }),
  );
  await expect(checkGitHubRateLimit(fetchMock, "test-token")).resolves.toMatchObject({
    checked: true,
    remaining: 4999,
    reset: 2000000000,
  });
  expect(fetchMock).toHaveBeenCalledWith(
    "https://api.github.com/rate_limit",
    expect.objectContaining({
      headers: expect.objectContaining({
        Authorization: "Bearer test-token",
      }),
    }),
  );
});
test("defers when GitHub core quota is exhausted", async () => {
  const fetchMock = jest.fn().mockResolvedValue(
    response(403, {
      resources: {
        core: {
          limit: 60,
          remaining: 0,
          reset: 2000000000,
        },
      },
    }),
  );
  await expect(checkGitHubRateLimit(fetchMock)).rejects.toMatchObject({
    code: "GITHUB_RATE_LIMIT",
    resetEpochSeconds: 2000000000,
  });
});

test("reads quota headers when the response body has no core resource", async () => {
  const fetchMock = jest.fn().mockResolvedValue(
    response(
      200,
      {},
      {
        "x-ratelimit-remaining": "5",
        "x-ratelimit-reset": "2000000000",
      },
    ),
  );
  await expect(checkGitHubRateLimit(fetchMock, "token")).resolves.toMatchObject({
    checked: true,
    remaining: 5,
    reset: 2000000000,
  });
});

test("uses retry headers when GitHub rejects with a throttling response", async () => {
  const fetchMock = jest.fn().mockResolvedValue(
    response(
      429,
      {},
      {
        "retry-after": "15",
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": "2000000000",
        "x-ratelimit-limit": "100",
      },
    ),
  );
  await expect(checkGitHubRateLimit(fetchMock, "token")).rejects.toMatchObject({
    code: "GITHUB_RATE_LIMIT",
    retryAfterSeconds: 15,
    resetEpochSeconds: 2000000000,
    message: expect.stringContaining("100; 0 remaining"),
  });
});

test("rejects other HTTP errors and tolerates an unreadable quota body", async () => {
  const failed = {
    status: 500,
    ok: false,
    headers: undefined,
    json: async () => ({}),
  };
  await expect(checkGitHubRateLimit(jest.fn().mockResolvedValue(failed), "token")).rejects.toThrow(
    "GitHub rate-limit endpoint returned HTTP 500",
  );
  const limited = {
    status: 403,
    ok: false,
    headers: undefined,
    json: async () => {
      throw new Error("invalid JSON");
    },
  };
  await expect(
    checkGitHubRateLimit(jest.fn().mockResolvedValue(limited), "token"),
  ).rejects.toMatchObject({
    code: "GITHUB_RATE_LIMIT",
    retryAfterSeconds: 60,
    message: expect.stringContaining("unknown limit"),
  });
});

test("uses default fetch and retry delay values", async () => {
  const fetchMock = jest.spyOn(globalThis, "fetch").mockResolvedValue(
    response(200, {
      resources: { core: { limit: 10, remaining: 9, reset: 2_000_000_000 } },
    }),
  );
  try {
    await expect(checkGitHubRateLimit(undefined, "token")).resolves.toMatchObject({
      checked: true,
      remaining: 9,
    });
  } finally {
    fetchMock.mockRestore();
  }
  expect(new GitHubRateLimitError("limited", 123).retryAfterSeconds).toBe(60);
});

test("keeps API requests anonymous when credential discovery fails", async () => {
  const fetchMock = jest
    .fn()
    .mockResolvedValue(
      response(200, { resources: { core: { remaining: 2, reset: 2_000_000_000 } } }),
    );
  await checkGitHubRateLimit(fetchMock, "", async () => {
    throw new Error("GitHub CLI is unavailable");
  });
  expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty("Authorization");
});
