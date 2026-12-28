import { expect, jest, test } from "@jest/globals";
import recordContainerSmokeResult from "../../../../src/package/smoke/container/record.mjs";

test("writes a container lifecycle result with shared check statuses", async () => {
  const write = jest.fn(async () => {});
  const validation = await recordContainerSmokeResult({
    runId: "run-1",
    resultFile: "/result.json",
    distribution: "centos-stream-10",
    label: "CentOS Stream 10",
    status: "passed",
    detail: "lifecycle passed",
    repositoryDetail: "checked later",
    provenanceDetail: "checked later",
    generated: "2026-12-01T12:00:00Z",
    smokeValidation: {
      run_id: "run-1",
      request_id: "1234",
      attempt: 2,
      stage: "smoke-3",
      candidate_digest: `sha256:${"a".repeat(64)}`,
    },
    write,
  });
  expect(validation.checks).toEqual(
    Object.fromEntries(
      [
        "install",
        "cli_available",
        "volume_create_mount",
        "file_lifecycle",
        "volume_unmount_delete",
        "service_shutdown",
      ].map((name) => [name, { status: "passed" }]),
    ),
  );
  expect(validation.smoke_job_result).toMatchObject({
    request_id: "1234",
    attempt: 2,
    stage: "smoke-3",
  });
  expect(validation.distributions[0]).toEqual({
    id: "centos-stream-10",
    label: "CentOS Stream 10",
    container_core: { status: "passed", detail: "lifecycle passed" },
  });
  expect(write).toHaveBeenCalledWith("/result.json", expect.stringContaining('"run_id": "run-1"'));
});
