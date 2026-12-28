import { expect, jest, test } from "@jest/globals";
import validateImageLabels from "../../../src/image/labels/validate.mjs";
jest.unstable_mockModule("node:fs/promises", () => ({
  appendFile: jest.fn(),
  cp: jest.fn(),
  readdir: jest.fn(async () => []),
  mkdir: jest.fn(),
  rm: jest.fn(),
  readFile: jest.fn(async () => {
    throw new Error("missing token");
  }),
}));
const { default: lifecycle } = await import("../../../src/conductor/kubernetes/lifecycle.mjs");
test("requires the original smoke identity", async () => {
  await expect(lifecycle({ runId: "one", target: "test" })).rejects.toThrow(
    "complete smoke identity environment is required",
  );
});
test.each([undefined, "[]"])("rejects invalid Smoke-3 expected labels: %s", async (labels) => {
  const environment = {
    CONDUCTOR_SMOKE_REQUEST_ID: "1234567890124",
    CONDUCTOR_SMOKE_ATTEMPT: "1",
    CONDUCTOR_SMOKE_STAGE: "smoke-3",
    CONDUCTOR_SMOKE_LANE: "rpm-stable",
    CONDUCTOR_SMOKE_DISTRIBUTION: "test",
    CONDUCTOR_SOURCE_REVISION: "a".repeat(40),
  };
  if (labels !== undefined) environment.CONDUCTOR_SMOKE_EXPECTED_LABELS = labels;
  await expect(
    lifecycle(
      { runId: "one", target: "test" },
      { environment, read: async () => "token", stage: jest.fn() },
    ),
  ).rejects.toThrow(labels === undefined ? "labels are required" : "must be an object");
});
test("rejects a conflicting Smoke-3 target distribution", async () => {
  const environment = {
    CONDUCTOR_SMOKE_REQUEST_ID: "1234567890124",
    CONDUCTOR_SMOKE_ATTEMPT: "1",
    CONDUCTOR_SMOKE_STAGE: "smoke-3",
    CONDUCTOR_SMOKE_LANE: "rpm-stable",
    CONDUCTOR_SMOKE_DISTRIBUTION: "debian",
    CONDUCTOR_SOURCE_REVISION: "a".repeat(40),
    CONDUCTOR_SMOKE_EXPECTED_LABELS: "{}",
  };
  await expect(
    lifecycle(
      { runId: "one", target: "ubuntu" },
      { environment, read: async () => "token", stage: jest.fn() },
    ),
  ).rejects.toThrow("target distribution is missing or conflicting");
});
test("stops before staging when the account file is unavailable", async () => {
  await expect(
    lifecycle(
      { runId: "one", target: "test" },
      {
        environment: {
          CONDUCTOR_SMOKE_REQUEST_ID: "12345678-1234-1234-1234-123456789abc",
          CONDUCTOR_SMOKE_ATTEMPT: "1",
          CONDUCTOR_SMOKE_STAGE: "smoke-2",
          CONDUCTOR_SMOKE_LANE: "rpm-stable",
          CONDUCTOR_SMOKE_DISTRIBUTION: "test",
          CONDUCTOR_SOURCE_REVISION: "a".repeat(40),
        },
      },
    ),
  ).rejects.toThrow("missing token");
});
test.each(["/packages", undefined])("isolates the smoke workspace for %s", async (repoDir) => {
  const submit = jest.fn(async () => ({ output: "checked", validation: { checks: {} } }));
  const copy = jest.fn(),
    remove = jest.fn(),
    make = jest.fn();
  const environment = repoDir
    ? {}
    : {
        CONDUCTOR_WORKSPACE_ROOT: "/work",
        CONDUCTOR_SMOKE_RESULT_ROOT: "/out",
        CONDUCTOR_KUBERNETES_API: "https://api",
        CONDUCTOR_KUBERNETES_TOKEN_FILE: "/token",
      };
  environment.CONDUCTOR_SMOKE_REQUEST_ID = "12345678-1234-1234-1234-123456789abc";
  environment.CONDUCTOR_SMOKE_ATTEMPT = "2";
  environment.CONDUCTOR_SMOKE_STAGE = repoDir ? "smoke-2" : "smoke-3";
  environment.CONDUCTOR_SMOKE_LANE = "rpm-stable";
  environment.CONDUCTOR_SMOKE_DISTRIBUTION = "test";
  environment.CONDUCTOR_SOURCE_REVISION = "a".repeat(40);
  if (!repoDir) environment.CONDUCTOR_SMOKE_EXPECTED_LABELS = JSON.stringify({ revision: "a" });
  const options = {
    environment,
    submit,
    copy,
    remove,
    make,
    read: async () => "token",
    stage: async ({ expectedLabels }) => {
      if (expectedLabels.revision) validateImageLabels({ revision: "a" }, expectedLabels);
      return "registry/image@sha256:" + "b".repeat(64);
    },
    client: jest.fn(),
  };
  const input = { repoDir, script: "check", image: "example", runId: "one", target: "test" };
  const lifecycleResult = await lifecycle(input, options);
  expect(lifecycleResult).toMatchObject({ stdout: "checked", code: 0 });
  const job = submit.mock.calls[0][0];
  expect(job.requestId).toBe(environment.CONDUCTOR_SMOKE_REQUEST_ID);
  expect(job.attempt).toBe(2);
  expect(job.stage).toBe(repoDir ? "smoke-2" : "smoke-3");
  expect(job.candidateDigest).toMatch(/^sha256:[a-f0-9]{64}$/);
  expect(job.args[0]).toContain("check");
  if (!repoDir)
    expect(lifecycleResult.validation.checks.image_labels).toEqual({
      status: "passed",
      digest: `sha256:${"b".repeat(64)}`,
      fields: ["revision"],
    });
  expect(copy).toHaveBeenCalledTimes(repoDir ? 1 : 0);
  expect(remove).toHaveBeenCalledWith(job.candidateDir, { recursive: true, force: true });
  submit.mockRejectedValueOnce(new Error("failed"));
  await expect(lifecycle(input, options)).rejects.toThrow("failed");
  expect(remove).toHaveBeenCalledTimes(2);
});

test.each(["registry/image@sha256:bad", "registry/image"])(
  "rejects a Smoke-3 staged image without an exact digest: %s",
  async (pinned) => {
    const environment = {
      CONDUCTOR_SMOKE_REQUEST_ID: "1234567890124",
      CONDUCTOR_SMOKE_ATTEMPT: "1",
      CONDUCTOR_SMOKE_STAGE: "smoke-3",
      CONDUCTOR_SMOKE_LANE: "rpm-stable",
      CONDUCTOR_SMOKE_DISTRIBUTION: "test",
      CONDUCTOR_SOURCE_REVISION: "a".repeat(40),
      CONDUCTOR_SMOKE_EXPECTED_LABELS: "{}",
    };
    await expect(
      lifecycle(
        { runId: "one", target: "test" },
        {
          environment,
          read: async () => "token",
          stage: async () => pinned,
          submit: async () => ({ output: "checked", validation: { checks: {} } }),
          remove: jest.fn(),
          make: jest.fn(),
        },
      ),
    ).rejects.toThrow("no verified digest");
  },
);

import runGeneratedSmokeJson from "../../../test-fixtures/run-generated-smoke-json.mjs";

test("rejects non-object checks from a Smoke-3 job result", async () => {
  const environment = {
    CONDUCTOR_SMOKE_REQUEST_ID: "1234567890124",
    CONDUCTOR_SMOKE_ATTEMPT: "1",
    CONDUCTOR_SMOKE_STAGE: "smoke-3",
    CONDUCTOR_SMOKE_LANE: "rpm-stable",
    CONDUCTOR_SMOKE_DISTRIBUTION: "test",
    CONDUCTOR_SOURCE_REVISION: "a".repeat(40),
    CONDUCTOR_SMOKE_EXPECTED_LABELS: "{}",
  };
  await expect(
    lifecycle(
      { runId: "one", target: "test" },
      {
        environment,
        read: async () => "token",
        stage: async () => `registry/image@sha256:${"b".repeat(64)}`,
        submit: async () => ({ output: "checked", validation: { checks: [] } }),
      },
    ),
  ).rejects.toThrow("checks must be an object");
});

test.each([
  ["centos-stream", "centos-stream-10"],
  ["rocky", "rocky-10"],
  ["alma", "almalinux-10"],
  ["oracle", "oracle-linux-10"],
  ["debian", "debian-bookworm"],
  ["ubuntu", "ubuntu-noble"],
])("validates generated Smoke-3 JSON for %s without injected checks", async (distribution, id) => {
  await runGeneratedSmokeJson(lifecycle, distribution, id);
});
