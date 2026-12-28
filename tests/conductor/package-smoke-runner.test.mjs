import { expect, jest, test } from "@jest/globals";
import createPackageSmokeRunner from "../../src/conductor/package-smoke-runner.mjs";

test("creates a Kubernetes client and submits the full smoke request", async () => {
  const env = jest.fn(
    (name, fallback) =>
      ({
        CONDUCTOR_KUBERNETES_TOKEN_FILE: "/token",
        CONDUCTOR_KUBERNETES_API: "https://api:443",
        CONDUCTOR_SMOKE_NAMESPACE: "smoke",
      })[name] ?? fallback,
  );
  const services = {
    env,
    readFile: jest.fn(async () => " auth-value "),
    createKubernetesClient: jest.fn(() => "client"),
    runKubernetesSmokeJob: jest.fn(async () => ({ run_id: "run-1" })),
    mkdir: jest.fn(),
  };
  const runtime = { log: jest.fn(), signal: new AbortController().signal };
  const config = { workspaceRoot: "/work", smokeResultRoot: "/results" };
  const run = createPackageSmokeRunner({ services, config, runtime });
  await expect(
    run({ runId: "run-1", builderImage: "builder@sha256:digest", attempt: 2 }),
  ).resolves.toEqual({ run_id: "run-1" });
  expect(services.createKubernetesClient).toHaveBeenCalledWith({
    apiRoot: "https://api:443",
    token: "auth-value",
  });
  expect(services.runKubernetesSmokeJob).toHaveBeenCalledWith(
    expect.objectContaining({
      runId: "run-1",
      attempt: 2,
      request: "client",
      environment: expect.objectContaining({
        CONDUCTOR_SMOKE_NAMESPACE: "smoke",
        CONDUCTOR_SMOKE_PVC: "",
      }),
      image: "builder@sha256:digest",
      workspaceRoot: "/work",
      smokeResultRoot: "/results",
      readFile: services.readFile,
      mkdir: services.mkdir,
      log: runtime.log,
      signal: runtime.signal,
    }),
  );
});
