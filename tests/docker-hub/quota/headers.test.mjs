import { expect, test } from "@jest/globals";
import parseQuotaHeaders from "../../../src/docker-hub/quota/headers.mjs";

const response = (status, headers = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: (name) => headers[name] || headers[name.toLowerCase()] || "" },
});

test("accepts the minimum remaining quota", () => {
  expect(
    parseQuotaHeaders(response(200, { "ratelimit-limit": "10", "ratelimit-remaining": "2" }), 2),
  ).toEqual({ checked: true, limit: 10, remaining: 2, windowSeconds: 3600 });
});
test("classifies throttled and unavailable responses", () => {
  expect(() => parseQuotaHeaders(response(429, { "retry-after": "45" }), 1)).toThrow(
    expect.objectContaining({ code: "DOCKER_HUB_RATE_LIMIT", retryAfterSeconds: 45 }),
  );
  expect(() => parseQuotaHeaders(response(503), 1)).toThrow(
    expect.objectContaining({ code: "DOCKER_HUB_UNAVAILABLE", retryAfterSeconds: 30 }),
  );
  expect(() => parseQuotaHeaders(response(404), 1)).toThrow(
    expect.objectContaining({ code: "DOCKER_HUB_UNAVAILABLE", retryAfterSeconds: 3600 }),
  );
  expect(() => parseQuotaHeaders(response(200), 1)).toThrow("omitted rate-limit headers");
});

test("rejects low quota and applies the retry window", () => {
  expect(() =>
    parseQuotaHeaders(
      response(200, { "ratelimit-limit": "60;w=90", "ratelimit-remaining": "2" }),
      3,
    ),
  ).toThrow(expect.objectContaining({ code: "DOCKER_HUB_RATE_LIMIT", retryAfterSeconds: 90 }));
  expect(() =>
    parseQuotaHeaders(
      response(200, {
        "ratelimit-limit": "60;w=90",
        "ratelimit-remaining": "2",
        "retry-after": "12",
      }),
      3,
    ),
  ).toThrow(expect.objectContaining({ code: "DOCKER_HUB_RATE_LIMIT", retryAfterSeconds: 12 }));
});
