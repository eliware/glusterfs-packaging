import { afterEach, expect, jest, test } from "@jest/globals";

const localProcess = jest.fn(async () => ({ code: 0, stdout: "local", stderr: "" }));
const kubernetesProcess = jest.fn(async () => ({ code: 0, stdout: "cluster", stderr: "" }));
jest.unstable_mockModule("../../../../src/package/smoke/container/local-process.mjs", () => ({
  default: localProcess,
}));
jest.unstable_mockModule("../../../../src/package/smoke/container/kubernetes-process.mjs", () => ({
  default: kubernetesProcess,
}));
const { default: runContainerProcess } =
  await import("../../../../src/package/smoke/container/process.mjs");

const serviceHost = process.env.KUBERNETES_SERVICE_HOST;
afterEach(() => {
  if (serviceHost === undefined) delete process.env.KUBERNETES_SERVICE_HOST;
  else process.env.KUBERNETES_SERVICE_HOST = serviceHost;
  localProcess.mockClear();
  kubernetesProcess.mockClear();
});

test("selects local process execution outside Kubernetes", async () => {
  delete process.env.KUBERNETES_SERVICE_HOST;
  const input = { runtime: "docker", image: "image", script: "check" };
  await expect(runContainerProcess(input)).resolves.toMatchObject({ stdout: "local" });
  expect(localProcess).toHaveBeenCalledWith(input);
  expect(kubernetesProcess).not.toHaveBeenCalled();
});

test("selects Kubernetes lifecycle execution in a cluster", async () => {
  process.env.KUBERNETES_SERVICE_HOST = "cluster";
  const input = { image: "image@sha256:digest", script: "check" };
  await expect(runContainerProcess(input)).resolves.toMatchObject({ stdout: "cluster" });
  expect(kubernetesProcess).toHaveBeenCalledWith(input);
  expect(localProcess).not.toHaveBeenCalled();
});
