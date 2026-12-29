import { expect, jest, test } from "@jest/globals";
import recordRpmContainerSmokeRun from "../../../../src/package/smoke/container/rpm-runner.mjs";
import recordRpmSmokeOutput from "../../../../src/package/smoke/container/launch/rpm.mjs";
import validateImageSmoke from "../../../../src/conductor/run/image/buildkit/validation.mjs";
import validateImageLabels from "../../../../src/image/labels/validate.mjs";

test("maps RPM distributions and records smoke details", async () => {
  const record = jest.fn(async (input) => input);
  const log = jest.fn();
  const validation = await recordRpmContainerSmokeRun({
    code: 0,
    stdout: "passed",
    stderr: "",
    runId: "run-1",
    resultFile: "/validation.json",
    distribution: "rocky",
    write: jest.fn(),
    record,
    log,
    setExitCode: jest.fn(),
  });
  expect(validation).toMatchObject({
    distribution: "rocky-10",
    label: "Rocky Linux 10",
    repositoryDetail: "verified by the conductor against the package repository",
    provenanceDetail: "generated and verified by the conductor after image publication",
  });
  expect(record).toHaveBeenCalledWith(expect.objectContaining({ status: "passed" }));
  expect(log).toHaveBeenCalled();
});

test("keeps unknown distribution names as their labels", async () => {
  const record = jest.fn(async (input) => input);
  const validation = await recordRpmContainerSmokeRun({
    code: 0,
    stdout: "ok",
    stderr: "",
    runId: "run-2",
    resultFile: "validation.json",
    distribution: "custom-rpm",
    write: jest.fn(),
    record,
    log: jest.fn(),
    setExitCode: jest.fn(),
  });
  expect(validation).toMatchObject({ distribution: "custom-rpm", label: "custom-rpm" });
});

test.each([
  ["centos-stream", "centos-stream-10", "CentOS Stream 10"],
  ["alma", "almalinux-10", "AlmaLinux 10"],
  ["oracle", "oracle-linux-10", "Oracle Linux 10"],
])("maps the %s distribution", async (distribution, id, label) => {
  const validation = await recordRpmContainerSmokeRun({
    code: 0,
    stdout: "ok",
    stderr: "",
    runId: "run-3",
    resultFile: "",
    distribution,
    write: jest.fn(),
    log: jest.fn(),
    setExitCode: jest.fn(),
  });
  expect(validation.distributions[0]).toMatchObject({ id, label });
});

test.each([
  ["centos-stream", "centos-stream-10"],
  ["rocky", "rocky-10"],
  ["alma", "almalinux-10"],
  ["oracle", "oracle-linux-10"],
])("records and validates RPM launcher labels for %s", async (distribution, id) => {
  const digest = `sha256:${"a".repeat(64)}`;
  const runId = "1234567890123";
  const requestId = "1234567890124";
  const laneId = "rpm-stable";
  const sourceCommit = "b".repeat(40);
  const labels = { "org.eliware.gluster.distribution": distribution };
  const actualLabels = validateImageLabels({ ...labels }, labels);
  const validation = {
    run_id: runId,
    lane: laneId,
    request_id: requestId,
    attempt: 2,
    distribution,
    stage: "smoke-3",
    source_commit: sourceCommit,
    candidate_digest: digest,
    checks: {
      image_labels: {
        status: "passed",
        digest,
        fields: Object.keys(actualLabels),
        values: actualLabels,
      },
    },
  };
  const record = await recordRpmSmokeOutput({
    core: { code: 0, stdout: "passed", stderr: "", validation },
    runId,
    resultFile: "/result.json",
    distribution,
    write: jest.fn(),
    log: jest.fn(),
    setExitCode: jest.fn(),
  });
  expect(record.checks.image_labels.digest).toBe(digest);
  expect(
    validateImageSmoke({
      validation: record,
      runId,
      lane: { id: laneId },
      distribution,
      expectedLabels: labels,
      identity: { ...validation, lane: laneId },
    }).checks.image_labels.digest,
  ).toBe(digest);
  expect(record.distributions[0].id).toBe(id);
});
