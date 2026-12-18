import { test, expect } from "@jest/globals";
import method from "../../../src/local-image/result/publication-state-file.mjs";

test("exposes the select publication state paths method", () =>
  expect(typeof method).toBe("function"));

import saved_path from "node:path";
import { jest as saved_jest, test as saved_test, expect as saved_expect } from "@jest/globals";
import saved_createFsPromisesMock from "../../../test-fixtures/mocks/fs-promises.mjs";
const saved_fs = saved_createFsPromisesMock(saved_jest);
saved_jest.spyOn(console, "log").mockImplementation(() => {});
saved_jest.unstable_mockModule("node:fs/promises", () => saved_fs.api);
const { default: saved_smokeTestLocalImage } = await import("../../../src/local-image/smoke.mjs");
const { default: saved_reconcilePendingImagePublication } =
  await import("../../../src/local-image/result/reconcile.mjs");
const saved_logicalPath = (value) => String(value).replaceAll("\\", "/");
saved_test.each([
  ["epel10-stable", "rpm", "centos-stream", "container-smoke.mjs"],
  ["epel10-rolling", "rpm", "centos-stream", "container-smoke.mjs"],
  ["debian-stable", "deb", "debian", "container-smoke-deb.mjs"],
  ["debian-rolling", "deb", "debian", "container-smoke-deb.mjs"],
  ["ubuntu-stable", "deb", "ubuntu", "container-smoke-deb.mjs"],
  ["ubuntu-rolling", "deb", "ubuntu", "container-smoke-deb.mjs"],
])(
  "uses the host Node smoke runner for the %s image lane",
  async (lane, packageFormat, distribution, smokeFile) => {
    const calls = [];
    const config = {
      packageFormat,
      distribution,
      image: `example/${lane}:test`,
      repoRoot: "/repo",
      runtime: "docker",
      validationFile: "/tmp/validation.json",
      conductorRunId: `run-${lane}`,
      loggedRun: async (command, args) => calls.push([command, args]),
      loggedInteractive: async (command, args) => calls.push([command, args]),
    };
    await saved_smokeTestLocalImage(config);
    saved_expect([calls[0][0], calls[0][1].map(saved_logicalPath)]).toEqual([
      "node",
      [`/repo/bin/${smokeFile.replace("container-smoke", "container-smoke")}`],
    ]);
  },
);
saved_test("reconciles a pending publication when the pushed digest is available", async () => {
  const directory = await saved_fs.api.mkdtemp("/tmp/gluster-image-reconcile-");
  const outputFile = saved_path.join(directory, "image-result.json");
  const pendingFile = `${outputFile}.pending`;
  const validationFile = saved_path.join(directory, "container-validation.json");
  await saved_fs.api.writeFile(validationFile, '{"passed":true}\n');
  await saved_fs.api.writeFile(
    pendingFile,
    JSON.stringify({
      status: "pending",
      image: "ghcr.io/eliware/ubuntu24-gluster:11.2",
      aliases: [],
      version: "11.2",
      distribution: "ubuntu",
      package_format: "deb",
      package_candidate: "ubuntu-stable-11.2",
      package_provenance: "/ubuntu/noble/stable/provenance.json",
      base_image: "ubuntu:24.04",
      base_image_digest: "sha256:base",
      source_ref: "v11.2",
      source_commit: "source",
      packaging_commit: "packaging",
      validation_file: validationFile,
      runtime: "docker",
      conductor_run_id: "run-reconcile",
      output_file: outputFile,
    }),
  );
  try {
    const result = await saved_reconcilePendingImagePublication(pendingFile, async () => ({
      stdout: "ghcr.io/eliware/ubuntu24-gluster@sha256:published-digest\n",
    }));
    saved_expect(result).toMatchObject({
      image: "ghcr.io/eliware/ubuntu24-gluster:11.2",
      digest: "sha256:published-digest",
      container_validation: {
        passed: true,
      },
    });
    await saved_expect(saved_fs.api.readFile(pendingFile, "utf8")).rejects.toThrow();
  } finally {
    await saved_fs.api.rm(directory, {
      recursive: true,
      force: true,
    });
  }
});
