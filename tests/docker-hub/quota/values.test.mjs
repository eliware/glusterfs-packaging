import { expect, test } from "@jest/globals";
import quotaValues from "../../../src/docker-hub/quota/values.mjs";

const response = (status, headers = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: (name) => headers[name] || headers[name.toLowerCase()] || "" },
});

test("parses quota values and the window length", () => {
  expect(
    quotaValues(response(200, { "ratelimit-limit": "100;w=900", "ratelimit-remaining": "80" })),
  ).toEqual({ retryAfter: null, limit: 100, remaining: 80, windowSeconds: 900 });
});
