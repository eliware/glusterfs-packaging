import { test, expect, jest } from "@jest/globals";
import prepareSmokeJob from "../../../../src/conductor/kubernetes/smoke/prepare-job.mjs";

const environment = {
  CONDUCTOR_SMOKE_NAMESPACE: "smoke",
  CONDUCTOR_SMOKE_PVC: "packaging",
  CONDUCTOR_WORKSPACE_PVC_SUBPATH: "staging/workspaces",
  CONDUCTOR_SMOKE_RESULT_PVC_SUBPATH: "staging/results",
  CONDUCTOR_SMOKE_NODE_SELECTOR: '{"pool":"disposable"}',
};
const lane = {
  id: "debian-stable",
  format: "deb",
  distribution: "debian",
  suite: "bookworm",
  sourceCommit: "a".repeat(40),
};
const options = {
  environment,
  lane,
  runId: "run-1",
  requestId: "12345678-1234-1234-1234-123456789abc",
  candidateDigest: `sha256:${"b".repeat(64)}`,
  candidateDir: "/work/run-1/candidate",
  workspaceRoot: "/work",
  smokeResultRoot: "/state/results",
  image: `ghcr.io/eliware/builder@sha256:${"c".repeat(64)}`,
  stage: "smoke-2",
  command: ["sh", "-ec"],
  args: ["test -d /candidate"],
  extraEnv: [{ name: "CHECK_MODE", value: "offline" }],
  mkdir: jest.fn(async () => {}),
};

test("prepares a configured smoke Job and result path", async () => {
  const prepared = await prepareSmokeJob(options);
  expect(prepared).toMatchObject({
    namespace: "smoke",
    name: expect.stringMatching(
      /^gluster-smoke-run-1-debian-stable-smoke-2-12345678-1-[a-f0-9]{10}$/,
    ),
    collectionUrl: "/apis/batch/v1/namespaces/smoke/jobs",
    resultFile:
      "/state/results/run-1/debian-stable/12345678-1234-1234-1234-123456789abc-smoke-2/validation.json",
  });
  expect(prepared.body.spec.template.spec.containers[0]).toMatchObject({
    command: ["sh", "-ec"],
    args: ["test -d /candidate"],
    env: expect.arrayContaining([{ name: "CHECK_MODE", value: "offline" }]),
  });
  expect(options.mkdir).toHaveBeenCalledWith(
    "/state/results/run-1/debian-stable/12345678-1234-1234-1234-123456789abc-smoke-2",
    { recursive: true },
  );
});

test("rejects missing configuration and invalid node selectors", async () => {
  await expect(prepareSmokeJob({ ...options, environment: {} })).rejects.toThrow(
    "CONDUCTOR_SMOKE_NAMESPACE is required",
  );
  await expect(
    prepareSmokeJob({
      ...options,
      environment: { ...environment, CONDUCTOR_SMOKE_NODE_SELECTOR: "[]" },
    }),
  ).rejects.toThrow("must be a JSON object");
  await expect(
    prepareSmokeJob({
      ...options,
      environment: { ...environment, CONDUCTOR_SMOKE_NODE_SELECTOR: "{" },
    }),
  ).rejects.toThrow("must be a JSON object");
});

test("validates a candidate path before creating the result directory", async () => {
  const mkdir = jest.fn(async () => {});
  await expect(
    prepareSmokeJob({ ...options, candidateDir: "/outside/candidate", mkdir }),
  ).rejects.toThrow("candidateRelative must be a safe relative path");
  expect(mkdir).not.toHaveBeenCalled();
});
