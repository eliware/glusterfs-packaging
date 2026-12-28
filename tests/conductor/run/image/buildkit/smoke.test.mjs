import { expect, jest, test } from "@jest/globals";
import runImageSmoke from "../../../../../src/conductor/run/image/buildkit/smoke.mjs";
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
    const run = jest.fn(async (_command, _args, options) => {
      files.set(
        options.env.CONTAINER_VALIDATION_FILE,
        JSON.stringify({
          run_id: "run-1",
          checks: Object.fromEntries(CONTAINER_CHECKS.map((name) => [name, { status: "passed" }])),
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
      source: "oci-archive:/image.tar:latest",
      digest: `sha256:${"b".repeat(64)}`,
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
    expect(validation.smoke_identity).toMatchObject({
      request_id: "1234567890123",
      attempt: 2,
      distribution: target,
    });
  },
);
