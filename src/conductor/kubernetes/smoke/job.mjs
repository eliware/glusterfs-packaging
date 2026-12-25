import path from "node:path";

const safeRelative = (value) =>
  value &&
  !path.posix.isAbsolute(value) &&
  value.split("/").every((part) => part && part !== "." && part !== ".." && !part.includes("\\"));

export default function createSmokeJob({
  name,
  namespace,
  requestId,
  runId,
  lane,
  stage,
  candidateDigest,
  candidateRelative,
  resultRelative,
  workspacePvcSubPath,
  resultPvcSubPath,
  pvcName,
  image,
  nodeSelector,
  imagePullSecret,
  command = ["node", "/usr/local/lib/gluster-packaging/bin/smoke-installed-package.mjs"],
  args,
  extraEnv = [],
}) {
  for (const [label, value] of Object.entries({
    workspacePvcSubPath,
    resultPvcSubPath,
    candidateRelative,
    resultRelative,
  }))
    if (!safeRelative(value)) throw new Error(`${label} must be a safe relative path`);
  if (!/^[a-f0-9-]{36}$/.test(requestId)) throw new Error("smoke request ID must be a UUID");
  if (!/^[^\s]+@sha256:[a-f0-9]{64}$/.test(image))
    throw new Error("smoke image must use an immutable SHA256 digest");
  if (!nodeSelector || Object.keys(nodeSelector).length === 0)
    throw new Error("smoke Jobs require a disposable worker node selector");
  const candidateSubPath = path.posix.join(workspacePvcSubPath, candidateRelative);
  const resultSubPath = path.posix.join(resultPvcSubPath, resultRelative);
  const job = {
    apiVersion: "batch/v1",
    kind: "Job",
    metadata: {
      name,
      namespace,
      labels: {
        "app.kubernetes.io/name": "gluster-packaging-smoke",
        "glusterfs.eliware.org/request-id": requestId,
        "glusterfs.eliware.org/lane": lane.id,
        "glusterfs.eliware.org/stage": stage,
        "glusterfs.eliware.org/candidate-sha": candidateDigest.slice("sha256:".length, 39),
      },
      annotations: {
        "glusterfs.eliware.org/candidate-digest": candidateDigest,
        "glusterfs.eliware.org/source-commit": lane.sourceCommit,
        "glusterfs.eliware.org/run-id": runId,
      },
    },
    spec: {
      backoffLimit: 0,
      activeDeadlineSeconds: 2400,
      ttlSecondsAfterFinished: 3600,
      template: {
        spec: {
          restartPolicy: "Never",
          automountServiceAccountToken: false,
          nodeSelector,
          ...(imagePullSecret ? { imagePullSecrets: [{ name: imagePullSecret }] } : {}),
          containers: [
            {
              name: "smoke",
              image,
              imagePullPolicy: "IfNotPresent",
              command,
              ...(args ? { args } : {}),
              env: [
                { name: "PACKAGE_FORMAT", value: lane.format },
                { name: "PACKAGE_DIR", value: "/candidate" },
                { name: "SMOKE_RESULT", value: "/result/validation.json" },
                { name: "SMOKE_BRICK_ROOT", value: "/scratch/bricks" },
                {
                  name: "SMOKE_DISTRIBUTION",
                  value:
                    lane.distributionId ||
                    (lane.format === "rpm"
                      ? "centos-stream-10"
                      : `${lane.distribution}-${lane.suite}`),
                },
                { name: "CONDUCTOR_RUN_ID", value: runId },
                ...extraEnv,
              ],
              securityContext: { privileged: true, runAsUser: 0 },
              resources: {
                requests: { cpu: "1", memory: "2Gi" },
                limits: { cpu: "4", memory: "8Gi" },
              },
              volumeMounts: [
                { name: "candidate", mountPath: "/candidate", readOnly: true },
                { name: "result", mountPath: "/result" },
                { name: "scratch", mountPath: "/scratch" },
              ],
            },
          ],
          volumes: [
            {
              name: "candidate",
              persistentVolumeClaim: { claimName: pvcName, readOnly: true },
            },
            { name: "result", persistentVolumeClaim: { claimName: pvcName } },
            { name: "scratch", emptyDir: { sizeLimit: "2Gi" } },
          ],
        },
      },
    },
  };
  job.spec.template.spec.containers[0].volumeMounts[0].subPath = candidateSubPath;
  job.spec.template.spec.containers[0].volumeMounts[1].subPath = resultSubPath;
  return job;
}
