import { expect, jest, test } from "@jest/globals";
import recordContainerSmokeRun from "../../../../src/package/smoke/container/runner.mjs";
import recordDebSmokeOutput from "../../../../src/package/smoke/container/launch/deb.mjs";
import validateImageSmoke from "../../../../src/conductor/run/image/buildkit/validation.mjs";
import validateImageLabels from "../../../../src/image/labels/validate.mjs";

const setup = () => ({
  record: jest.fn(async (input) => ({ status: input.status, detail: input.detail })),
  log: jest.fn(),
  setExitCode: jest.fn(),
});

test("delegates a passing result with trimmed output details", async () => {
  const input = setup();
  const validation = await recordContainerSmokeRun({
    code: 0,
    stdout: "first\nlast\n",
    stderr: "",
    runId: "run-1",
    resultFile: "/validation.json",
    distribution: "debian-bookworm",
    label: "Debian 12",
    repositoryDetail: "repository checked",
    provenanceDetail: "provenance checked",
    validation: { request_id: "1234", attempt: 2, stage: "smoke-3" },
    record: input.record,
    log: input.log,
    setExitCode: input.setExitCode,
  });
  expect(input.record).toHaveBeenCalledWith(
    expect.objectContaining({
      runId: "run-1",
      smokeValidation: { request_id: "1234", attempt: 2, stage: "smoke-3" },
    }),
  );
  expect(input.log).toHaveBeenCalledWith(JSON.stringify(validation, null, 2));
  expect(input.setExitCode).not.toHaveBeenCalled();
});

test("delegates failed output and sets the child exit code", async () => {
  const input = setup();
  await recordContainerSmokeRun({
    code: 2,
    stdout: "",
    stderr: "failed\nwith detail",
    runId: "run-2",
    resultFile: "/validation.json",
    distribution: "centos-stream-10",
    label: "CentOS Stream 10",
    repositoryDetail: "repository checked",
    provenanceDetail: "provenance checked",
    record: input.record,
    log: input.log,
    setExitCode: input.setExitCode,
    now: () => new Date("2026-12-27T08:30:00Z"),
  });
  expect(input.record).toHaveBeenCalledWith(expect.objectContaining({ runId: "run-2" }));
  expect(input.setExitCode).toHaveBeenCalledWith(2);
});

test.each([
  ["debian", "debian-bookworm"],
  ["ubuntu", "ubuntu-noble"],
])("records and validates DEB launcher labels for %s", async (distribution, id) => {
  const digest = `sha256:${"a".repeat(64)}`;
  const runId = "1234567890123";
  const requestId = "1234567890124";
  const laneId = "deb-stable";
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
  const record = await recordDebSmokeOutput({
    output: { code: 0, stdout: "passed", stderr: "", validation },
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
