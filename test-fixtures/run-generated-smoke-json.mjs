import { expect, jest } from "@jest/globals";
import collectSmokeJobResult from "../src/conductor/kubernetes/smoke/result.mjs";
import recordContainerSmokeResult from "../src/package/smoke/container/record.mjs";
import validateImageLabels from "../src/image/labels/validate.mjs";
import validateImageSmoke from "../src/conductor/run/image/buildkit/validation.mjs";

export default async function runGeneratedSmokeJson(lifecycle, distribution, id) {
  const digest = `sha256:${"b".repeat(64)}`;
  const runId = "1234567890123";
  const laneId = "lane-1";
  const requestId = "1234567890124";
  const attempt = 2;
  const sourceCommit = "a".repeat(40);
  const stage = "smoke-3";
  const expectedLabels = { revision: sourceCommit, distribution };
  const environment = {
    CONDUCTOR_SMOKE_REQUEST_ID: requestId,
    CONDUCTOR_SMOKE_ATTEMPT: String(attempt),
    CONDUCTOR_SMOKE_STAGE: stage,
    CONDUCTOR_SMOKE_LANE: laneId,
    CONDUCTOR_SMOKE_DISTRIBUTION: distribution,
    CONDUCTOR_SOURCE_REVISION: sourceCommit,
    CONDUCTOR_SMOKE_EXPECTED_LABELS: JSON.stringify(expectedLabels),
  };
  const submit = jest.fn(async ({ args, lane }) => {
    const generatedPrintf = args[0].split("\n").find((line) => line.startsWith("printf '{"));
    expect(generatedPrintf).toContain('"candidate_digest":"%s"');
    const format = generatedPrintf.match(/^printf '(.+)' /)?.[1];
    const values = [
      runId,
      laneId,
      requestId,
      String(attempt),
      distribution,
      stage,
      sourceCommit,
      digest,
    ];
    const generatedJson = format.replace(/%s/g, () => values.shift()).replace(/\\n$/, "\n");
    const rawResult = JSON.parse(generatedJson);
    expect(rawResult).not.toHaveProperty("checks");
    const resultFile = "/result/validation.json";
    const collected = await collectSmokeJobResult({
      request: async (url) =>
        url.includes("/pods?")
          ? { items: [{ metadata: { name: "smoke-pod" } }] }
          : "generated job logs",
      namespace: "packaging",
      name: "smoke-job",
      lane,
      runId,
      identity: {
        laneId,
        requestId,
        attempt,
        distribution,
        stage,
        sourceCommit,
        candidateDigest: digest,
      },
      resultFile,
      readFile: async () => JSON.stringify(rawResult),
      log: jest.fn(),
      captureLogs: true,
    });
    return collected;
  });
  const result = await lifecycle(
    { image: "oci-archive:/image.tar:latest", script: "lifecycle", target: distribution, runId },
    {
      environment,
      stage: async ({ expectedLabels: labels }) => {
        validateImageLabels({ ...labels }, labels);
        return { reference: `ghcr.io/eliware/staging@${digest}`, labels };
      },
      submit,
      read: async () => "token",
      make: jest.fn(),
      remove: jest.fn(),
      client: jest.fn(),
    },
  );

  const record = await recordContainerSmokeResult({
    runId,
    resultFile: "/result.json",
    distribution: id,
    label: distribution,
    status: "passed",
    detail: "passed",
    repositoryDetail: "checked",
    provenanceDetail: "checked",
    smokeValidation: result.validation,
    generated: "2026-12-28T00:00:00Z",
    write: jest.fn(),
  });
  expect(record.checks.image_labels).toEqual({
    status: "passed",
    digest,
    fields: Object.keys(expectedLabels),
    values: expectedLabels,
  });
  expect(
    validateImageSmoke({
      validation: record,
      runId,
      lane: { id: laneId },
      distribution,
      expectedLabels,
      identity: {
        run_id: runId,
        lane: laneId,
        request_id: requestId,
        attempt,
        distribution,
        stage,
        source_commit: sourceCommit,
        candidate_digest: digest,
      },
    }),
  ).toMatchObject({ checks: { image_labels: { digest } } });
}
