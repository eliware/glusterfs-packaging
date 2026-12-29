import { expect, jest, test } from "@jest/globals";
import recordDebSmokeOutput from "../../../../../src/package/smoke/container/launch/deb.mjs";
import validateImageSmoke from "../../../../../src/conductor/run/image/buildkit/validation.mjs";
import validateImageLabels from "../../../../../src/image/labels/validate.mjs";

test.each([
  ["debian", "debian-bookworm"],
  ["ubuntu", "ubuntu-noble"],
])("writes and validates DEB launcher proof for %s", async (distribution, id) => {
  const digest = `sha256:${"a".repeat(64)}`;
  const runId = "1234567890123";
  const lane = { id: "deb-stable" };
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
