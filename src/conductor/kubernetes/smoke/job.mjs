import validateFields from "./validate-fields.mjs";
import path from "node:path";
import validateSmokeJobInput from "./input-validation.mjs";
import validateSmokeEnvironment from "./job/environment.mjs";
export default function createSmokeJob(input) {
  const {
    name,
    namespace,
    requestId,
    attempt,
    runId,
    lane,
    stage,
    candidateDigest,
    identityKey,
    candidateRelative,
    resultRelative,
    workspacePvcSubPath,
    resultPvcSubPath,
    pvcName,
    fuseDeviceName,
    image,
    nodeSelector,
    imagePullSecret,
    command = ["node", "/usr/local/lib/gluster-packaging/bin/smoke-installed-package.mjs"],
    args,
    extraEnv = [],
  } = input;
  validateSmokeEnvironment(extraEnv);
  validateFields(
    runId,
    requestId,
    lane.id,
    lane.distributionId ?? lane.distribution ?? lane.id,
    stage,
  );
  validateSmokeJobInput(input);
  const candidateSubPath = path.posix.join(workspacePvcSubPath, candidateRelative);
  const resultSubPath = path.posix.join(resultPvcSubPath, resultRelative);
  const packageDir = stage === "smoke-2" ? "/repo" : "/candidate";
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
        "glusterfs.eliware.org/attempt": String(attempt),
        "glusterfs.eliware.org/distribution": lane.distributionId || lane.distribution || lane.id,
        "glusterfs.eliware.org/identity-key": identityKey,
        "glusterfs.eliware.org/candidate-sha": candidateDigest.slice("sha256:".length, 39),
      },
      annotations: {
        "glusterfs.eliware.org/candidate-digest": candidateDigest,
        "glusterfs.eliware.org/source-commit": lane.sourceCommit,
        "glusterfs.eliware.org/run-id": runId,
        "glusterfs.eliware.org/request-id": requestId,
        "glusterfs.eliware.org/lane": lane.id,
        "glusterfs.eliware.org/stage": stage,
        "glusterfs.eliware.org/attempt": String(attempt),
        "glusterfs.eliware.org/distribution": lane.distributionId || lane.distribution || lane.id,
        "glusterfs.eliware.org/identity-key": identityKey,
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
                { name: "PACKAGE_DIR", value: packageDir },
                { name: "SMOKE_RESULT", value: "/result/validation.json" },
                { name: "SMOKE_BRICK_ROOT", value: "/scratch/bricks" },
                { name: "SMOKE_MOUNT_ROOT", value: "/scratch/mounts" },
                {
                  name: "SMOKE_DISTRIBUTION",
                  value:
                    lane.distributionId ||
                    (lane.format === "rpm"
                      ? "centos-stream-10"
                      : `${lane.distribution}-${lane.suite}`),
                },
                { name: "CONDUCTOR_RUN_ID", value: runId },
                { name: "CONDUCTOR_SMOKE_LANE", value: lane.id },
                { name: "CONDUCTOR_SMOKE_REQUEST_ID", value: requestId },
                { name: "CONDUCTOR_SMOKE_ATTEMPT", value: String(attempt) },
                { name: "CONDUCTOR_SMOKE_STAGE", value: stage },
                {
                  name: "CONDUCTOR_SMOKE_DISTRIBUTION",
                  value: lane.distributionId || lane.distribution || lane.id,
                },
                { name: "CONDUCTOR_SOURCE_REVISION", value: lane.sourceCommit },
                { name: "CONDUCTOR_SMOKE_CANDIDATE_DIGEST", value: candidateDigest },
                ...extraEnv,
              ],
              securityContext: {
                privileged: false,
                allowPrivilegeEscalation: false,
                runAsUser: 0,
                capabilities: { drop: ["ALL"], add: ["SYS_ADMIN", "DAC_OVERRIDE"] },
                seccompProfile: { type: "RuntimeDefault" },
              },
              resources: {
                requests: { cpu: "1", memory: "2Gi", [fuseDeviceName]: "1" },
                limits: { cpu: "4", memory: "8Gi", [fuseDeviceName]: "1" },
              },
              volumeMounts: [
                {
                  name: "candidate",
                  mountPath: packageDir,
                  readOnly: true,
                },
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
