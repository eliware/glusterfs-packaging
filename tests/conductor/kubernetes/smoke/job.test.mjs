import { test, expect } from "@jest/globals";
import createSmokeJob from "../../../../src/conductor/kubernetes/smoke/job.mjs";

const input = () => ({
  name: "smoke-job",
  namespace: "smoke",
  requestId: "1234567890124",
  attempt: 2,
  identityKey: "identity-key",
  runId: "12345",
  lane: {
    id: "epel10-stable",
    format: "rpm",
    distribution: "epel10",
    sourceCommit: "a".repeat(40),
  },
  stage: "smoke-1",
  candidateDigest: `sha256:${"b".repeat(64)}`,
  candidateRelative: "12345/candidate",
  resultRelative: "12345/epel10/1234567890124/2/epel10/smoke-1/identity-key",
  workspacePvcSubPath: "staging/workspaces",
  resultPvcSubPath: "staging/results",
  pvcName: "packaging",
  fuseDeviceName: "devices.example.org/fuse",
  image: `ghcr.io/eliware/builder@sha256:${"c".repeat(64)}`,
  nodeSelector: { "eliware.org/pool": "disposable-smoke" },
});

test("creates a restricted isolated smoke Job with read-only candidate data", () => {
  const job = createSmokeJob({ ...input(), imagePullSecret: "registry-auth" });
  expect(job.spec.template.spec.volumes[0].persistentVolumeClaim.claimName).toBe("packaging");
  expect(job.spec.template.spec.volumes[1].persistentVolumeClaim.claimName).toBe("packaging");
  expect(job.spec.template.spec).toMatchObject({
    automountServiceAccountToken: false,
    nodeSelector: { "eliware.org/pool": "disposable-smoke" },
    imagePullSecrets: [{ name: "registry-auth" }],
  });
  expect(job.spec.template.spec.containers[0]).toMatchObject({
    resources: {
      requests: { "devices.example.org/fuse": "1" },
      limits: { "devices.example.org/fuse": "1" },
    },
    securityContext: {
      privileged: false,
      allowPrivilegeEscalation: false,
      runAsUser: 0,
      capabilities: { drop: ["ALL"], add: ["SYS_ADMIN", "DAC_OVERRIDE"] },
      seccompProfile: { type: "RuntimeDefault" },
    },
    volumeMounts: expect.arrayContaining([
      {
        name: "candidate",
        mountPath: "/candidate",
        readOnly: true,
        subPath: "staging/workspaces/12345/candidate",
      },
      {
        name: "result",
        mountPath: "/result",
        subPath: "staging/results/12345/epel10/1234567890124/2/epel10/smoke-1/identity-key",
      },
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
  expect(container.env).toContainEqual({ name: "SMOKE_BRICK_ROOT", value: "/scratch/bricks" });
  expect(container.env).toContainEqual({ name: "SMOKE_MOUNT_ROOT", value: "/scratch/mounts" });
  expect(container.env).toContainEqual({ name: "SIGNED_CANDIDATE", value: "true" });
  expect(job.metadata.labels["glusterfs.eliware.org/stage"]).toBe("smoke-2-debian-bookworm");
});

test("rejects extra environment variables that override protected paths", () => {
  expect(() =>
    createSmokeJob({
      ...input(),
      extraEnv: [{ name: "SMOKE_RESULT", value: "/candidate/validation.json" }],
    }),
  ).toThrow("cannot override protected smoke variables");
});

test.each([
  {
    workspacePvcSubPath: "staging/shared",
    candidateRelative: "12345/candidate",
    resultPvcSubPath: "staging/shared/12345/candidate",
  },
  {
    workspacePvcSubPath: "staging/shared/12345/epel10/smoke-1",
    candidateRelative: "candidate",
    resultPvcSubPath: "staging/shared",
    resultRelative: "12345/epel10/smoke-1/candidate",
  },
  {
    workspacePvcSubPath: "staging/shared",
    candidateRelative: "12345",
    resultPvcSubPath: "staging/shared",
    resultRelative: "12345",
  },
])("rejects overlapping smoke PVC subpaths", (changes) => {
  expect(() => createSmokeJob({ ...input(), ...changes })).toThrow("must not overlap");
});

test("attaches signed packages at the Smoke-2 path", () => {
  const job = createSmokeJob({ ...input(), stage: "smoke-2" });
  expect(job.spec.template.spec.containers[0].env).toContainEqual({
    name: "PACKAGE_DIR",
    value: "/repo",
  });
  expect(job.spec.template.spec.containers[0].volumeMounts[0]).toMatchObject({
    mountPath: "/repo",
    readOnly: true,
  });
});

test("derives distribution defaults from the target format", () => {
  const job = createSmokeJob({
    ...input(),
    lane: { ...input().lane, distribution: undefined },
  });
  const container = job.spec.template.spec.containers[0];
  expect(job.metadata.labels["glusterfs.eliware.org/distribution"]).toBe(input().lane.id);
  expect(container.env).toContainEqual({
    name: "SMOKE_DISTRIBUTION",
    value: "centos-stream-10",
  });
});
