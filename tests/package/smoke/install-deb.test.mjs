import { expect, jest, test } from "@jest/globals";
const lifecycleJob = jest.fn(async () => ({ stdout: "ok", validation: { request_id: "1234" } }));
jest.unstable_mockModule("../../../src/conductor/kubernetes/lifecycle.mjs", () => ({
  default: lifecycleJob,
}));
const { default: runDebSmoke } = await import("../../../src/package/smoke/install-deb.mjs");

const input = {
  repoDir: "/repo",
  target: "debian-bookworm",
  resultFile: "/result",
  conductorRunId: "run-1",
  runtime: "docker",
};

test("runs a DEB smoke test and records success", async () => {
  const run = jest.fn(async () => {});
  const writeValidation = jest.fn(async () => {});
  await runDebSmoke(input, {
    run,
    writeValidation,
    buildLifecycle: () => "lifecycle",
    log: jest.fn(),
  });
  expect(run).toHaveBeenCalledWith(
    "docker",
    expect.arrayContaining(["debian:12-slim", "-euc", "lifecycle"]),
  );
  expect(writeValidation).toHaveBeenCalledWith(
    expect.objectContaining({
      resultFile: "/result",
      record: expect.objectContaining({ run_id: "run-1", package_format: "deb" }),
    }),
  );
});

test("rejects invalid settings and writes failure validation when configured", async () => {
  const earlyDependencies = {
    run: async () => {},
    writeValidation: jest.fn(),
    buildLifecycle: () => "lifecycle",
    log: jest.fn(),
  };
  await expect(runDebSmoke({ ...input, conductorRunId: "" }, earlyDependencies)).rejects.toThrow(
    "CONDUCTOR_RUN_ID",
  );
  await expect(runDebSmoke({ ...input, repoDir: "" }, earlyDependencies)).rejects.toThrow(
    "REPO_DIR",
  );
  await expect(runDebSmoke({ ...input, target: "unknown" }, earlyDependencies)).rejects.toThrow(
    "unknown DEB smoke target",
  );
  const writeValidation = jest.fn(async () => {});
  await expect(
    runDebSmoke(input, {
      run: async () => {
        throw new Error("install failed");
      },
      writeValidation,
      buildLifecycle: () => "lifecycle",
      log: jest.fn(),
    }),
  ).rejects.toThrow("install failed");
  expect(writeValidation).toHaveBeenCalledWith(expect.objectContaining({ resultFile: "/result" }));
  writeValidation.mockClear();
  await expect(
    runDebSmoke(
      { ...input, resultFile: "" },
      {
        run: async () => {
          throw new Error("install failed");
        },
        writeValidation,
        buildLifecycle: () => "lifecycle",
        log: jest.fn(),
      },
    ),
  ).rejects.toThrow("install failed");
  expect(writeValidation).not.toHaveBeenCalled();
});

test("uses a Kubernetes Job in the cluster", async () => {
  process.env.KUBERNETES_SERVICE_HOST = "cluster";
  try {
    const writeValidation = jest.fn();
    const buildLifecycle = jest.fn(() => "script");
    await runDebSmoke(input, {
      writeValidation,
      buildLifecycle,
      log: jest.fn(),
    });
    expect(lifecycleJob).toHaveBeenCalledTimes(1);
    expect(buildLifecycle).toHaveBeenCalledWith({
      mountPath: "/scratch/mounts",
      brickPath: "/scratch/bricks",
    });
    expect(writeValidation).toHaveBeenCalledWith(
      expect.objectContaining({
        record: expect.objectContaining({
          distributions: [expect.objectContaining({ smoke_validation: { request_id: "1234" } })],
        }),
      }),
    );
  } finally {
    delete process.env.KUBERNETES_SERVICE_HOST;
  }
});

test("runs Ubuntu with the offline builder and FUSE", async () => {
  const run = jest.fn();
  const image = "ghcr.io/eliware/glusterfs-ubuntu-noble-package-builder@sha256:" + "b".repeat(64);
  process.env.UBUNTU_BUILDER_IMAGE = image;
  try {
    await runDebSmoke(
      { ...input, target: "ubuntu-noble" },
      { run, writeValidation: jest.fn(), buildLifecycle: () => "check", log: jest.fn() },
    );
    expect(run).toHaveBeenCalledWith(
      "docker",
      expect.arrayContaining([image, "--device=/dev/fuse", "--cap-drop=ALL"]),
    );
  } finally {
    delete process.env.UBUNTU_BUILDER_IMAGE;
  }
});
