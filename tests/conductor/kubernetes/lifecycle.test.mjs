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
test("requires the original smoke identity through the lifecycle coordinator", async () => {
  await expect(lifecycle({ runId: "12345", target: "test" })).rejects.toThrow(
    "complete smoke identity environment with a decimal request ID is required",
  );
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
  environment.CONDUCTOR_SMOKE_REQUEST_ID = "1234567890124";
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
      if (!expectedLabels.revision) return "registry/image@sha256:" + "b".repeat(64);
      return {
        reference: "registry/image@sha256:" + "b".repeat(64),
        labels: expectedLabels,
      };
    },
    client: jest.fn(),
  };
  const input = { repoDir, script: "check", image: "example", runId: "12345", target: "test" };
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
      values: { revision: "a" },
    });
  expect(copy).toHaveBeenCalledTimes(repoDir ? 1 : 0);
  expect(remove).toHaveBeenCalledWith(job.candidateDir, { recursive: true, force: true });
  submit.mockRejectedValueOnce(new Error("failed"));
  await expect(lifecycle(input, options)).rejects.toThrow("failed");
  expect(remove).toHaveBeenCalledTimes(2);
  submit.mockResolvedValueOnce({
    output: "failed",
    validation: { checks: { install: { status: "failed" } } },
  });
  await expect(lifecycle(input, options)).rejects.toThrow("failed validation checks");
  expect(remove).toHaveBeenCalledTimes(3);
  const stageFailureRemove = jest.fn();
  await expect(
    lifecycle(input, {
      ...options,
      stage: async () => {
        throw new Error("staging failed");
      },
      remove: stageFailureRemove,
    }),
  ).rejects.toThrow("staging failed");
  expect(stageFailureRemove).toHaveBeenCalledTimes(1);
});

import runGeneratedSmokeJson from "../../../test-fixtures/run-generated-smoke-json.mjs";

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
