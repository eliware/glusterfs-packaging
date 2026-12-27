import { test, expect, jest } from "@jest/globals";
import runLocalImageSmoke from "../../../src/local-image/smoke/runner.mjs";

test.each([
  ["rpm", "centos-stream", "container-smoke.mjs"],
  ["deb", "debian", "container-smoke-deb.mjs"],
])(
  "runs the %s smoke script with its lane environment",
  async (packageFormat, distribution, file) => {
    const loggedRun = jest.fn(async () => {});
    const config = {
      packageFormat,
      distribution,
      image: "example/image:test",
      repoRoot: "/repo",
      runtime: "podman",
      validationFile: "/tmp/validation.json",
      conductorRunId: "run-1",
      loggedRun,
    };
    await runLocalImageSmoke(config);
    expect(loggedRun).toHaveBeenCalledWith("node", [`/repo/bin/${file}`], {
      env: expect.objectContaining({
        IMAGE_TAG: config.image,
        IMAGE: config.image,
        IMAGE_DISTRIBUTION: distribution,
        DISTRIBUTION: distribution,
        CONTAINER_VALIDATION_FILE: config.validationFile,
        CONTAINER_RUNTIME: config.runtime,
        CONDUCTOR_RUN_ID: config.conductorRunId,
      }),
    });
  },
);
