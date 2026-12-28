import { jest } from "@jest/globals";

const fs = {
  mkdir: jest.fn(async () => {}),
  readFile: jest.fn(async () =>
    JSON.stringify({
      checks: {
        install: { status: "passed" },
        service_start: { status: "passed" },
        volume_create_mount: { status: "passed" },
        file_lifecycle: { status: "passed" },
        volume_unmount_delete: { status: "passed" },
        service_shutdown: { status: "passed" },
      },
      distributions: [{ id: "centos", package_core: { status: "passed" } }],
    }),
  ),
};
const run = jest.fn(async (_command, _args, { env }) => {
  fs.lastEnv = env;
  if (fs.failure) throw new Error("smoke failed");
});
jest.unstable_mockModule("node:fs/promises", () => fs);
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: (_name, fallback) => fallback,
    run,
  }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({
    env: (_name, fallback) => fallback,
    run,
  }))()["run"],
}));
const { default: runPackageSmoke2Target } = await import("../../src/package/lane-target.mjs");

const input = (overrides = {}) => ({
  lane: { id: "epel10-stable", format: "rpm" },
  packageDir: "/candidate/rpm",
  smokeWorkspace: "/workspace",
  candidateRoot: "/candidate",
  target_os: "centos-stream-10",
  priorRecords: [],
  localStatus: () => ({ update: jest.fn(async () => {}) }),
  withLocalStageLock: async (_name, operation) => operation(),
  log: jest.fn(),
  repoRoot: "/repo",
  runId: "run-1",
  onResult: jest.fn(),
  ...overrides,
});

test("package smoke target records a validated run", async () => {
  const options = input();
  await expect(runPackageSmoke2Target(options)).resolves.toMatchObject({
    target_os: "centos-stream-10",
    workflow: "local-docker",
    run_id: "run-1",
  });
  expect(options.onResult).toHaveBeenCalledTimes(1);
  expect(fs.lastEnv.UNSIGNED_CANDIDATE).toBe("0");
  await runPackageSmoke2Target(input({ candidateRoot: null }));
  expect(fs.lastEnv.UNSIGNED_CANDIDATE).toBe("0");
});

test("package smoke target records a failure before it throws", async () => {
  fs.failure = true;
  const status = { update: jest.fn(async () => {}) };
  await expect(runPackageSmoke2Target(input({ localStatus: () => status }))).rejects.toThrow(
    "smoke failed",
  );
  expect(status.update).toHaveBeenLastCalledWith(expect.objectContaining({ state: "failure" }));
  fs.failure = false;
});

test("identifies Kubernetes checks", async () => {
  delete fs.failure;
  process.env.KUBERNETES_SERVICE_HOST = "cluster";
  try {
    await expect(runPackageSmoke2Target(input())).resolves.toMatchObject({
      workflow: "kubernetes",
    });
  } finally {
    delete process.env.KUBERNETES_SERVICE_HOST;
  }
});
