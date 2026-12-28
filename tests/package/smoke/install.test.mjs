import { expect, jest, test } from "@jest/globals";
const lifecycleJob = jest.fn(async () => ({ stdout: "ok", validation: { request_id: "1234" } }));
jest.unstable_mockModule("../../../src/conductor/kubernetes/lifecycle.mjs", () => ({
  default: lifecycleJob,
}));
const { default: runRpmSmoke } = await import("../../../src/package/smoke/install.mjs");

const target = { id: "centos-stream-10", image: "centos:stream10", repositories: ["repo"] };
const setup = (overrides = {}) => {
  const writeValidation = jest.fn(async () => {});
  const run = jest.fn(async () => ({ stdout: "ok" }));
  const input = {
    repoDir: "/repo",
    runtime: "docker",
    conductorRunId: "run-1",
    targets: [target],
    resultFile: "/result",
    unsignedCandidate: true,
  };
  const dependencies = {
    exists: async () => true,
    run,
    writeValidation,
    createCheck: () => ({ script: "check", parse: () => ({ status: "passed", detail: "ok" }) }),
    buildLifecycle: jest.fn(() => "lifecycle"),
    log: jest.fn(),
    logError: jest.fn(),
    ...overrides,
  };
  return { input, dependencies, run, writeValidation };
};

test("runs selected RPM smoke checks and writes validation", async () => {
  const state = setup({ selected: undefined });
  await runRpmSmoke(state.input, state.dependencies);
  expect(state.run).toHaveBeenCalledWith(
    "docker",
    expect.arrayContaining(["centos:stream10", "-euc", "lifecycle"]),
    { capture: true },
  );
  expect(state.writeValidation).toHaveBeenCalledWith(
    expect.objectContaining({
      resultFile: "/result",
      record: expect.objectContaining({
        run_id: "run-1",
        distributions: [expect.objectContaining({ package_core: { status: "passed" } })],
      }),
    }),
  );
  await runRpmSmoke(
    { ...state.input, unsignedCandidate: false },
    {
      ...state.dependencies,
      readFile: async () => JSON.stringify([{ ...target, label: "Baseline" }]),
    },
  );
});

test("rejects missing inputs, unknown targets, and failed multi-target baselines", async () => {
  const state = setup();
  await expect(
    runRpmSmoke({ ...state.input, conductorRunId: "" }, state.dependencies),
  ).rejects.toThrow("CONDUCTOR_RUN_ID");
  await expect(
    runRpmSmoke(state.input, { ...state.dependencies, exists: async () => false }),
  ).rejects.toThrow("repository directory");
  await expect(
    runRpmSmoke(
      {
        ...state.input,
        targets: [
          { ...target, id: "other-1", label: "Other" },
          { ...target, id: "other-2" },
        ],
      },
      {
        ...state.dependencies,
        run: jest.fn(async () => ({ stdout: "" })),
      },
    ),
  ).rejects.toThrow("one or more EL10 package core smoke tests failed");
});

test("records target failures before rejecting the smoke run", async () => {
  const state = setup({
    run: jest.fn(async () => {
      throw new Error("install failed");
    }),
  });
  await expect(runRpmSmoke(state.input, state.dependencies)).rejects.toThrow(
    "one or more EL10 package core smoke tests failed",
  );
  expect(state.dependencies.logError).toHaveBeenCalledWith(
    "[centos-stream-10] package core failed: install failed",
  );
});

test("uses a Kubernetes Job in the cluster", async () => {
  process.env.KUBERNETES_SERVICE_HOST = "cluster";
  try {
    const { input, dependencies } = setup();
    await runRpmSmoke(input, dependencies);
    expect(lifecycleJob).toHaveBeenCalledTimes(1);
    expect(dependencies.buildLifecycle).toHaveBeenCalledWith(
      expect.objectContaining({
        mountPath: "/scratch/mounts",
        brickPath: "/scratch/bricks",
      }),
    );
    expect(dependencies.writeValidation).toHaveBeenCalledWith(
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
