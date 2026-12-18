import { test, expect } from "@jest/globals";
import * as module from "../../../src/docker-hub/quota/errors.mjs";

test("creates rate limit errors with a default retry delay", () => {
  const error = new module.DockerHubRateLimitError("limited");
  expect(error).toMatchObject({
    name: "DockerHubRateLimitError",
    code: "DOCKER_HUB_RATE_LIMIT",
    retryAfterSeconds: 3600,
    message: "limited",
  });
});

test("creates rate limit errors with a supplied retry delay", () => {
  expect(new module.DockerHubRateLimitError("limited", 90).retryAfterSeconds).toBe(90);
});

test("creates unavailable errors with default and supplied retry delays", () => {
  expect(new module.DockerHubUnavailableError("offline")).toMatchObject({
    name: "DockerHubUnavailableError",
    code: "DOCKER_HUB_UNAVAILABLE",
    retryAfterSeconds: 30,
  });
  expect(new module.DockerHubUnavailableError("offline", 5).retryAfterSeconds).toBe(5);
});

import { default as m_src_docker_hub_quota_mjs_checkDockerHubRateLimit } from "../../../src/docker-hub/quota/check-rate-limit.mjs";
import { DockerHubUnavailableError as m_src_docker_hub_quota_mjs_DockerHubUnavailableError } from "../../../src/docker-hub/quota/errors.mjs";
import { default as m_src_docker_hub_quota_mjs_isDockerHubReference } from "../../../src/docker-hub/quota/reference.mjs";
import {
  jest as m_src_docker_hub_quota_mjs_jest,
  test as m_src_docker_hub_quota_mjs_test,
  expect as m_src_docker_hub_quota_mjs_expect,
} from "@jest/globals";
const m_src_docker_hub_quota_mjs_response = (status, headers, body = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: new Map(Object.entries(headers)),
  json: async () => body,
});
m_src_docker_hub_quota_mjs_test("recognizes Docker Hub shorthand references", () => {
  m_src_docker_hub_quota_mjs_expect(
    m_src_docker_hub_quota_mjs_isDockerHubReference("almalinux:10"),
  ).toBe(true);
  m_src_docker_hub_quota_mjs_expect(
    m_src_docker_hub_quota_mjs_isDockerHubReference("quay.io/almalinux:10"),
  ).toBe(false);
});
m_src_docker_hub_quota_mjs_test("defers when Docker Hub reports no remaining quota", async () => {
  const fetchMock = m_src_docker_hub_quota_mjs_jest
    .fn()
    .mockResolvedValueOnce(
      m_src_docker_hub_quota_mjs_response(
        200,
        {},
        {
          token: "test-token",
        },
      ),
    )
    .mockResolvedValueOnce(
      m_src_docker_hub_quota_mjs_response(429, {
        "ratelimit-limit": "100;w=3600",
        "ratelimit-remaining": "0;w=3600",
      }),
    );
  await m_src_docker_hub_quota_mjs_expect(
    m_src_docker_hub_quota_mjs_checkDockerHubRateLimit(["almalinux:10"], fetchMock, {
      credentials: {
        username: "test-user",
        password: "test-token",
      },
    }),
  ).rejects.toMatchObject({
    code: "DOCKER_HUB_RATE_LIMIT",
    retryAfterSeconds: 3600,
  });
  m_src_docker_hub_quota_mjs_expect(fetchMock).toHaveBeenCalledTimes(2);
});
m_src_docker_hub_quota_mjs_test("returns quota when Docker Hub has capacity", async () => {
  const fetchMock = m_src_docker_hub_quota_mjs_jest
    .fn()
    .mockResolvedValueOnce(
      m_src_docker_hub_quota_mjs_response(
        200,
        {},
        {
          token: "test-token",
        },
      ),
    )
    .mockResolvedValueOnce(
      m_src_docker_hub_quota_mjs_response(200, {
        "ratelimit-limit": "100;w=3600",
        "ratelimit-remaining": "42;w=3600",
      }),
    );
  await m_src_docker_hub_quota_mjs_expect(
    m_src_docker_hub_quota_mjs_checkDockerHubRateLimit(["almalinux:10"], fetchMock, {
      credentials: {
        username: "test-user",
        password: "test-token",
      },
    }),
  ).resolves.toMatchObject({
    checked: true,
    remaining: 42,
  });
});
m_src_docker_hub_quota_mjs_test(
  "rejects a Docker Hub response that omits quota headers",
  async () => {
    const fetchMock = m_src_docker_hub_quota_mjs_jest
      .fn()
      .mockResolvedValueOnce(
        m_src_docker_hub_quota_mjs_response(
          200,
          {},
          {
            token: "test-token",
          },
        ),
      )
      .mockResolvedValueOnce(m_src_docker_hub_quota_mjs_response(200, {}));
    await m_src_docker_hub_quota_mjs_expect(
      m_src_docker_hub_quota_mjs_checkDockerHubRateLimit(["almalinux:10"], fetchMock, {
        credentials: {
          username: "test-user",
          password: "test-token",
        },
      }),
    ).rejects.toBeInstanceOf(m_src_docker_hub_quota_mjs_DockerHubUnavailableError);
  },
);
m_src_docker_hub_quota_mjs_test("rejects quota below the configured safety floor", async () => {
  const fetchMock = m_src_docker_hub_quota_mjs_jest
    .fn()
    .mockResolvedValueOnce(
      m_src_docker_hub_quota_mjs_response(
        200,
        {},
        {
          token: "test-token",
        },
      ),
    )
    .mockResolvedValueOnce(
      m_src_docker_hub_quota_mjs_response(200, {
        "ratelimit-limit": "100;w=3600",
        "ratelimit-remaining": "20;w=3600",
      }),
    );
  await m_src_docker_hub_quota_mjs_expect(
    m_src_docker_hub_quota_mjs_checkDockerHubRateLimit(["almalinux:10"], fetchMock, {
      credentials: {
        username: "test-user",
        password: "test-token",
      },
      minimumRemaining: 24,
    }),
  ).rejects.toMatchObject({
    code: "DOCKER_HUB_RATE_LIMIT",
  });
});
