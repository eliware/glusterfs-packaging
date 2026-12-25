import { test, expect } from "@jest/globals";
import createSmokeJob from "../../../../src/conductor/kubernetes/smoke/job.mjs";

const input = () => ({
  name: "smoke-job",
  namespace: "smoke",
  requestId: "12345678-1234-1234-1234-123456789abc",
  runId: "run-1",
  lane: {
    id: "epel10-stable",
    format: "rpm",
    distribution: "epel10",
    sourceCommit: "a".repeat(40),
  },
  stage: "smoke-1",
  candidateDigest: `sha256:${"b".repeat(64)}`,
  candidateRelative: "run-1/candidate",
  resultRelative: "run-1/epel10/smoke-1",
  workspacePvcSubPath: "staging/workspaces",
  resultPvcSubPath: "staging/results",
  pvcName: "packaging",
  image: `ghcr.io/eliware/builder@sha256:${"c".repeat(64)}`,
  nodeSelector: { "eliware.org/pool": "disposable-smoke" },
});

test("creates a privileged isolated smoke Job with read-only candidate data", () => {
  const job = createSmokeJob({ ...input(), imagePullSecret: "registry-auth" });
  expect(job.spec.template.spec).toMatchObject({
    automountServiceAccountToken: false,
    nodeSelector: { "eliware.org/pool": "disposable-smoke" },
    imagePullSecrets: [{ name: "registry-auth" }],
  });
  expect(job.spec.template.spec.containers[0]).toMatchObject({
    securityContext: { privileged: true, runAsUser: 0 },
    volumeMounts: expect.arrayContaining([
      {
        name: "candidate",
        mountPath: "/candidate",
        readOnly: true,
        subPath: "staging/workspaces/run-1/candidate",
      },
      { name: "result", mountPath: "/result", subPath: "staging/results/run-1/epel10/smoke-1" },
    ]),
  });
  expect(job.metadata.labels["glusterfs.eliware.org/candidate-sha"]).toBe("b".repeat(32));
  expect(job.metadata.annotations["glusterfs.eliware.org/candidate-digest"]).toBe(
    `sha256:${"b".repeat(64)}`,
  );
});

test("supports direct shell smoke stages for each package target", () => {
  const job = createSmokeJob({
    ...input(),
    lane: { ...input().lane, format: "deb", distribution: "debian", suite: "bookworm" },
    stage: "smoke-2-debian-bookworm",
    command: ["bash", "-euc"],
    args: ["install and verify"],
    extraEnv: [{ name: "SIGNED_CANDIDATE", value: "true" }],
  });
  const container = job.spec.template.spec.containers[0];
  expect(container.command).toEqual(["bash", "-euc"]);
  expect(container.args).toEqual(["install and verify"]);
  expect(container.env).toContainEqual({ name: "SMOKE_DISTRIBUTION", value: "debian-bookworm" });
  expect(container.env).toContainEqual({ name: "SIGNED_CANDIDATE", value: "true" });
  expect(job.metadata.labels["glusterfs.eliware.org/stage"]).toBe("smoke-2-debian-bookworm");
});

test("rejects unsafe paths and incomplete isolation settings", () => {
  for (const path of [
    "../candidate",
    "candidate/../escape",
    "candidate/./file",
    "candidate\\escape",
    "/absolute",
  ])
    expect(() => createSmokeJob({ ...input(), candidateRelative: path })).toThrow(
      "safe relative path",
    );
  expect(() => createSmokeJob({ ...input(), requestId: "bad" })).toThrow("UUID");
  expect(() => createSmokeJob({ ...input(), image: "ghcr.io/eliware/builder:latest" })).toThrow(
    "immutable SHA256",
  );
  expect(() => createSmokeJob({ ...input(), nodeSelector: {} })).toThrow("disposable worker");
  expect(() => createSmokeJob({ ...input(), resultPvcSubPath: "../escape" })).toThrow(
    "safe relative path",
  );
});
