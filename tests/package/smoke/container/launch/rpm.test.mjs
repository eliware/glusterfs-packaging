import { expect, jest, test } from "@jest/globals";
import recordRpmSmokeOutput from "../../../../../src/package/smoke/container/launch/rpm.mjs";
import validateImageSmoke from "../../../../../src/conductor/run/image/buildkit/validation.mjs";
import validateImageLabels from "../../../../../src/image/labels/validate.mjs";

const targets = [
  ["centos-stream", "centos-stream-10"],
  ["rocky", "rocky-10"],
  ["alma", "almalinux-10"],
  ["oracle", "oracle-linux-10"],
];

test.each(targets)("writes and validates RPM launcher proof for %s", async (distribution, id) => {
  const digest = `sha256:${"a".repeat(64)}`;
  const runId = "1234567890123";
  const lane = { id: "rpm-stable" };
  const requestId = "1234567890124";
  const sourceCommit = "b".repeat(40);
  const labels = { "org.eliware.gluster.distribution": distribution };
  const verified = validateImageLabels({ ...labels }, labels);
  const validation = {
    run_id: runId,
    lane: lane.id,
    request_id: requestId,
    attempt: 2,
    distribution,
    stage: "smoke-3",
    source_commit: sourceCommit,
    candidate_digest: digest,
    checks: {
      image_labels: { status: "passed", digest, fields: Object.keys(verified), values: verified },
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
  expect(record.distributions[0].id).toBe(id);
  expect(
    validateImageSmoke({
      validation: record,
      runId,
      lane,
      distribution,
      expectedLabels: labels,
      identity: { ...validation, lane: lane.id },
    }).checks.image_labels.digest,
  ).toBe(digest);
});
