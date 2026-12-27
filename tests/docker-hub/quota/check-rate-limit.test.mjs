import { expect, jest, test } from "@jest/globals";
import checkQuota from "../../../src/docker-hub/quota/check-rate-limit.mjs";

const response = (status, body = {}, headers = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: (name) => headers[name] || headers[name.toLowerCase()] || "" },
  json: async () => body,
});
const readyResponses = (
  headers = { "ratelimit-limit": "100;w=3600", "ratelimit-remaining": "80" },
) =>
  jest
    .fn()
    .mockResolvedValueOnce(response(200, { token: "access" }))
    .mockResolvedValueOnce(response(200, {}, headers));
const options = { credentials: { username: "user", secret: "token" } };

test("skips checks when references do not use moving Docker Hub tags", async () => {
  await expect(checkQuota(["ghcr.io/example/image:tag"], jest.fn())).resolves.toEqual({
    checked: false,
  });
  await expect(
    checkQuota(
      [`docker.io/library/alpine@sha256:${"a".repeat(64)}`, "ghcr.io/example/image"],
      jest.fn(),
    ),
  ).resolves.toEqual({
    checked: false,
  });
});

test("requires credentials before requesting a token", async () => {
  await expect(
    checkQuota(["alpine:latest"], jest.fn(), {
      readCredentials: async () => null,
    }),
  ).rejects.toThrow("Docker Hub authentication is required");
});

test("checks quota headers with a token and returns the parsed window", async () => {
  const fetch = readyResponses();
  await expect(checkQuota(["docker.io/library/alpine:latest"], fetch, options)).resolves.toEqual({
    checked: true,
    limit: 100,
    remaining: 80,
    windowSeconds: 3600,
  });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][1]).toMatchObject({ method: "HEAD" });
});

test("uses the global fetch implementation when no fetch function is supplied", async () => {
  const fetch = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(response(200, { token: "access" }))
    .mockResolvedValueOnce(
      response(200, {}, { "ratelimit-limit": "50", "ratelimit-remaining": "40" }),
    );
  try {
    await expect(
      checkQuota(["alpine:latest"], undefined, { credentials: options.credentials }),
    ).resolves.toMatchObject({ checked: true, remaining: 40 });
  } finally {
    fetch.mockRestore();
  }
});

test("wraps token request errors and HTTP failures", async () => {
  await expect(
    checkQuota(
      ["alpine:latest"],
      jest.fn(async () => {
        throw new Error("offline");
      }),
      options,
    ),
  ).rejects.toMatchObject({ code: "DOCKER_HUB_UNAVAILABLE", retryAfterSeconds: 30 });
  for (const [status, delay] of [
    [401, 3600],
    [503, 30],
  ]) {
    const fetch = jest.fn().mockResolvedValue(response(status));
    await expect(checkQuota(["alpine:latest"], fetch, options)).rejects.toMatchObject({
      code: "DOCKER_HUB_UNAVAILABLE",
      retryAfterSeconds: delay,
    });
  }
});

test("wraps manifest errors and uses retry-after for throttled responses", async () => {
  const failure = jest
    .fn()
    .mockResolvedValueOnce(response(200, { token: "access" }))
    .mockRejectedValueOnce(new Error("network down"));
  await expect(checkQuota(["alpine:latest"], failure, options)).rejects.toMatchObject({
    code: "DOCKER_HUB_UNAVAILABLE",
    message: expect.stringContaining("quota request failed"),
  });
  const throttled = jest
    .fn()
    .mockResolvedValueOnce(response(200, { token: "access" }))
    .mockResolvedValueOnce(response(429, {}, { "retry-after": "45" }));
  await expect(checkQuota(["alpine:latest"], throttled, options)).rejects.toMatchObject({
    code: "DOCKER_HUB_RATE_LIMIT",
    retryAfterSeconds: 45,
  });
  const noRetryHeader = jest
    .fn()
    .mockResolvedValueOnce(response(200, { token: "access" }))
    .mockResolvedValueOnce(response(429));
  await expect(checkQuota(["alpine:latest"], noRetryHeader, options)).rejects.toMatchObject({
    code: "DOCKER_HUB_RATE_LIMIT",
    retryAfterSeconds: 3600,
  });
  const exhaustedWithQuotaHeaders = jest
    .fn()
    .mockResolvedValueOnce(response(200, { token: "access" }))
    .mockResolvedValueOnce(
      response(429, {}, { "ratelimit-limit": "100;w=3600", "ratelimit-remaining": "0;w=3600" }),
    );
  await expect(
    checkQuota(["alpine:latest"], exhaustedWithQuotaHeaders, options),
  ).rejects.toMatchObject({
    code: "DOCKER_HUB_RATE_LIMIT",
    retryAfterSeconds: 3600,
  });
});

test("reports unavailable manifest responses and missing rate-limit headers", async () => {
  for (const [status, delay] of [
    [404, 3600],
    [500, 30],
  ]) {
    const fetch = jest
      .fn()
      .mockResolvedValueOnce(response(200, { token: "access" }))
      .mockResolvedValueOnce(response(status));
    await expect(checkQuota(["alpine:latest"], fetch, options)).rejects.toMatchObject({
      code: "DOCKER_HUB_UNAVAILABLE",
      retryAfterSeconds: delay,
    });
  }
  await expect(checkQuota(["alpine:latest"], readyResponses({}), options)).rejects.toThrow(
    "Docker Hub quota response omitted rate-limit headers",
  );
});

test("applies the configured minimum and parses or defaults the quota window", async () => {
  await expect(
    checkQuota(
      ["alpine:latest"],
      readyResponses({ "ratelimit-limit": "60;w=90", "ratelimit-remaining": "0" }),
      { ...options, minimumRemaining: 1 },
    ),
  ).rejects.toMatchObject({ code: "DOCKER_HUB_RATE_LIMIT", retryAfterSeconds: 90 });
  await expect(
    checkQuota(
      ["alpine:latest"],
      readyResponses({ "ratelimit-limit": "100;w=3600", "ratelimit-remaining": "20" }),
      { ...options, minimumRemaining: 24 },
    ),
  ).rejects.toMatchObject({ code: "DOCKER_HUB_RATE_LIMIT", retryAfterSeconds: 3600 });
  await expect(
    checkQuota(
      ["alpine:latest"],
      readyResponses({ "ratelimit-limit": "60", "ratelimit-remaining": "2" }),
      { ...options, minimumRemaining: 3 },
    ),
  ).rejects.toMatchObject({ code: "DOCKER_HUB_RATE_LIMIT", retryAfterSeconds: 3600 });
  await expect(
    checkQuota(
      ["alpine:latest"],
      readyResponses({
        "ratelimit-limit": "60;w=90",
        "ratelimit-remaining": "2",
        "retry-after": "12",
      }),
      { ...options, minimumRemaining: 3 },
    ),
  ).rejects.toMatchObject({ code: "DOCKER_HUB_RATE_LIMIT", retryAfterSeconds: 12 });
});
