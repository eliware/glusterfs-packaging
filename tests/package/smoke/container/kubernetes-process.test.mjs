import { afterEach, expect, jest, test } from "@jest/globals";

const lifecycleJob = jest.fn(async () => ({ stdout: "ok" }));
jest.unstable_mockModule("../../../../src/conductor/kubernetes/lifecycle.mjs", () => ({
  default: lifecycleJob,
}));
const { default: runKubernetesContainerProcess } =
  await import("../../../../src/package/smoke/container/kubernetes-process.mjs");

const environmentNames = [
  "IMAGE_DISTRIBUTION",
  "CONDUCTOR_SMOKE_DISTRIBUTION",
  "PACKAGE_FORMAT",
  "CONDUCTOR_RUN_ID",
];
const originalEnvironment = Object.fromEntries(
  environmentNames.map((name) => [name, process.env[name]]),
);
afterEach(() => {
  for (const name of environmentNames) {
    if (originalEnvironment[name] === undefined) delete process.env[name];
    else process.env[name] = originalEnvironment[name];
  }
  lifecycleJob.mockClear();
});

test("dispatches the pinned image smoke to the Kubernetes lifecycle", async () => {
  process.env.IMAGE_DISTRIBUTION = "debian";
  process.env.CONDUCTOR_SMOKE_DISTRIBUTION = "debian";
  process.env.PACKAGE_FORMAT = "deb";
  process.env.CONDUCTOR_RUN_ID = "run-1";
  await runKubernetesContainerProcess({ image: "example", script: "check" });
  expect(lifecycleJob).toHaveBeenCalledWith({
    image: "example",
    script: "check",
    format: "deb",
    target: "debian",
    runId: "run-1",
  });
});

test.each([
  [undefined, "debian"],
  ["ubuntu", "debian"],
])("rejects missing or conflicting Smoke-3 target %s", (target, expected) => {
  if (target === undefined) delete process.env.IMAGE_DISTRIBUTION;
  else process.env.IMAGE_DISTRIBUTION = target;
  process.env.CONDUCTOR_SMOKE_DISTRIBUTION = expected;
  expect(() => runKubernetesContainerProcess({ image: "image", script: "check" })).toThrow(
    "target distribution is missing or conflicting",
  );
  expect(lifecycleJob).not.toHaveBeenCalled();
});
