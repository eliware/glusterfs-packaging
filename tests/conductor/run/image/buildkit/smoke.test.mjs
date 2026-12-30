import recordDebSmokeOutput from "../../../../../src/package/smoke/container/launch/deb.mjs";
import validateImageSmoke from "../../../../../src/conductor/run/image/buildkit/validation.mjs";
import { expect, jest, test } from "@jest/globals";
import runImageSmoke from "../../../../../src/conductor/run/image/buildkit/smoke.mjs";
import recordContainerSmokeResult from "../../../../../src/package/smoke/container/record.mjs";
import validateImageLabels from "../../../../../src/image/labels/validate.mjs";
import { CONTAINER_CHECKS } from "../../../../../src/validation-schema/checks.mjs";

const targets = [
  ["centos-stream", "rpm", "centos-stream-10", "bin/container-smoke.mjs"],
  ["rocky", "rpm", "rocky-10", "bin/container-smoke.mjs"],
  ["alma", "rpm", "almalinux-10", "bin/container-smoke.mjs"],
  ["oracle", "rpm", "oracle-linux-10", "bin/container-smoke.mjs"],
  ["debian", "deb", "debian-bookworm", "bin/container-smoke-deb.mjs"],
  ["ubuntu", "deb", "ubuntu-noble", "bin/container-smoke-deb.mjs"],
];

test.each(targets)(
  "passes the exact Smoke-3 target for %s without ambient variables",
  async (target, format, id, script) => {
    const files = new Map();
    const expectedLabels = { "org.eliware.gluster.distribution": target };
    const run = jest.fn(async (_command, _args, options) => {
      files.set(
        options.env.CONTAINER_VALIDATION_FILE,
        JSON.stringify({
          run_id: "run-1",
          smoke_job_result: {
            run_id: "run-1",
            lane: "lane-1",
            request_id: "1234567890123",
            attempt: 2,
            distribution: target,
            stage: "smoke-3",
            source_commit: "a".repeat(40),
            candidate_digest: `sha256:${"b".repeat(64)}`,
            checks: {
              image_labels: { status: "passed", digest: `sha256:${"b".repeat(64)}` },
            },
          },
          checks: {
            ...Object.fromEntries(CONTAINER_CHECKS.map((name) => [name, { status: "passed" }])),
            image_labels: {
              status: "passed",
              digest: `sha256:${"b".repeat(64)}`,
              fields: ["org.eliware.gluster.distribution"],
            },
          },
          distributions: [{ id, container_core: { status: "passed" } }],
        }),
      );
    });
    const validation = await runImageSmoke({
      lane: { id: "lane-1", format, sourceCommit: "a".repeat(40) },
      distribution: target,
      environment: { KUBERNETES_SERVICE_HOST: "cluster" },
      repoRoot: "/app",
      imageResultFile: "/work/image.json",
      runId: "run-1",
      requestId: "1234567890123",
      attempt: 2,
      source: "oci-archive:/image.tar",
      digest: `sha256:${"b".repeat(64)}`,
      expectedLabels,
      actualLabels: { ...expectedLabels, "org.opencontainers.image.title": "GlusterFS" },
      signal: undefined,
      run,
      rm: jest.fn(),
      readFile: async (file) => files.get(file),
      writeFile: async (file, data) => files.set(file, data),
    });
    expect(run).toHaveBeenCalledWith(
      "node",
      [`/app/${script}`],
      expect.objectContaining({
        env: expect.objectContaining({
          IMAGE_DISTRIBUTION: target,
          CONDUCTOR_SMOKE_DISTRIBUTION: target,
          CONDUCTOR_SMOKE_ATTEMPT: "2",
        }),
      }),
    );
    expect(validation.smoke_identity).toEqual({
      run_id: "run-1",
      lane: "lane-1",
      request_id: "1234567890123",
      attempt: 2,
      distribution: target,
      stage: "smoke-3",
      source_commit: "a".repeat(40),
      candidate_digest: `sha256:${"b".repeat(64)}`,
    });
  },
);

test.each(targets)(
  "accepts real smoke writer output with image labels for %s",
  async (target, format, id) => {
    const files = new Map();
    const expectedLabels = { "org.eliware.gluster.distribution": target };
    const run = jest.fn(async (_command, _args, options) => {
      const smokeValidation = {
        run_id: "run-1",
        lane: "lane-1",
        request_id: "1234567890123",
        attempt: 2,
        distribution: target,
        stage: "smoke-3",
        source_commit: "a".repeat(40),
        candidate_digest: `sha256:${"b".repeat(64)}`,
      };
      const verifiedLabels = validateImageLabels(
        { "org.eliware.gluster.distribution": target },
        expectedLabels,
      );
      smokeValidation.checks = {
        image_labels: {
          status: "passed",
          digest: smokeValidation.candidate_digest,
          fields: Object.keys(verifiedLabels),
        },
      };
      const output = await recordContainerSmokeResult({
        runId: "run-1",
        resultFile: options.env.CONTAINER_VALIDATION_FILE,
        distribution: id,
        label: target,
        status: "passed",
        detail: "passed",
        repositoryDetail: "checked",
        provenanceDetail: "checked",
        smokeValidation,
        generated: "2026-12-28T00:00:00Z",
        write: async (file, data) => files.set(file, data),
      });
      files.set(options.env.CONTAINER_VALIDATION_FILE, JSON.stringify(output));
    });
    await expect(
      runImageSmoke({
        lane: { id: "lane-1", format, sourceCommit: "a".repeat(40) },
        distribution: target,
        environment: {},
        repoRoot: "/app",
        imageResultFile: "/result.json",
        runId: "run-1",
        requestId: "1234567890123",
        attempt: 2,
        source: "oci-archive:/image.tar",
        digest: `sha256:${"b".repeat(64)}`,
        expectedLabels,
        actualLabels: { ...expectedLabels, "org.opencontainers.image.title": "GlusterFS" },
        run,
        rm: jest.fn(),
        readFile: async (file) => files.get(file),
        writeFile: async (file, data) => files.set(file, data),
      }),
    ).resolves.toMatchObject({ checks: { image_labels: { status: "passed" } } });
  },
);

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
