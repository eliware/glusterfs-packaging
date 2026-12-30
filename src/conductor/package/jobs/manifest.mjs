import assert from "node:assert/strict";

const bootstrap = `set -euo pipefail
for dir in /lane /input /exchange; do
  awk -v dir="$dir" '$5 == dir && / - fuse[.]glusterfs / {ok=1} END {exit !ok}' /proc/self/mountinfo || {
    echo "Gluster required at $dir" >&2
    exit 1
  }
done
test "$(cat /lane/.lane)" = "$LANE"
test "$(stat -f -c %T /workspace)" = tmpfs
until test -f /input/writer; do sleep 1; done
test "$(cat /input/writer)" = "$JOB_UID:$POD_UID"
test "$(cat /exchange/request)" = "$IDENTITY"
cd /workspace
mkdir tools
cp /input/context.tar context.tar
echo "$BUNDLE  context.tar" | sha256sum --check
tar xf context.tar -C tools
rm context.tar
exec bash tools/containers/package-job.sh`;

export default function manifest({
  lane,
  builderImage,
  requestId,
  attempt,
  fields,
  buildArgs,
  identity,
  bundle,
}) {
  const run = fields.conductor_run_id;
  assert.match(lane.id, /^(epel10|debian|ubuntu)-(stable|rolling)$/);
  assert.equal(lane.id, lane.distribution + "-" + fields.channel);
  assert.match(run, /^\d+$/);
  assert.match(requestId, /^\d+$/);
  assert.equal(attempt, 1);
  const name = "package-" + requestId + "-" + attempt;
  const root = "workspaces/" + run + "/" + name;
  const variables = Object.fromEntries(
    buildArgs.map((item) => [item.split("=")[0], item.slice(item.indexOf("=") + 1)]),
  );
  const securityContext = {
    allowPrivilegeEscalation: false,
    readOnlyRootFilesystem: true,
    capabilities: { drop: ["ALL"] },
  };
  const mount = (name, mountPath, subPath, readOnly = false) => ({
    name,
    mountPath,
    subPath,
    ...(readOnly ? { readOnly } : {}),
  });
  const pvc = (name, claimName) => ({ name, persistentVolumeClaim: { claimName } });
  const env = Object.entries({
    ...variables,
    LANE: lane.id,
    BUNDLE: bundle,
    IDENTITY: identity,
    REQUEST_ID: requestId,
    ATTEMPT: String(attempt),
  }).map(([name, value]) => ({ name, value }));
  for (const [name, fieldPath] of [
    ["POD_UID", "metadata.uid"],
    ["JOB_UID", "metadata.labels['batch.kubernetes.io/controller-uid']"],
  ])
    env.push({ name, valueFrom: { fieldRef: { apiVersion: "v1", fieldPath } } });
  return {
    apiVersion: "batch/v1",
    kind: "Job",
    metadata: { name, namespace: "glusterfs-build" },
    spec: {
      backoffLimit: 0,
      activeDeadlineSeconds: 3600,
      parallelism: 1,
      completions: 1,
      podReplacementPolicy: "Failed",
      template: {
        spec: {
          restartPolicy: "Never",
          automountServiceAccountToken: false,
          enableServiceLinks: false,
          serviceAccountName: "glusterfs-builder",
          nodeSelector: {
            "kubernetes.io/arch": "amd64",
            "kubernetes.io/os": "linux",
            "node-role.kubernetes.io/worker": "",
          },
          securityContext: {
            runAsNonRoot: true,
            runAsUser: 10001,
            runAsGroup: 10001,
            seccompProfile: { type: "RuntimeDefault" },
          },
          initContainers: [
            {
              name: "runtime",
              image: variables.NODE_RUNTIME_IMAGE,
              command: ["cp", "-r", "/opt/nodejs/26/.", "/runtime/"],
              securityContext,
              volumeMounts: [{ name: "runtime", mountPath: "/runtime" }],
            },
          ],
          containers: [
            {
              name: "builder",
              image: builderImage,
              command: ["/bin/bash", "-c", bootstrap],
              env,
              securityContext,
              resources: {
                requests: { cpu: "2", memory: "2Gi" },
                limits: { cpu: "4", memory: "4Gi" },
              },
              volumeMounts: [
                mount("lane", "/lane", lane.id),
                mount("exchange", "/input", root + "/input", true),
                mount("exchange", "/exchange", root + "/output"),
                { name: "runtime", mountPath: "/opt/nodejs/26", readOnly: true },
                ...["/workspace", "/tmp", "/var/tmp"].map((mountPath) => ({
                  name: "ram",
                  mountPath,
                })),
              ],
            },
          ],
          volumes: [
            pvc("lane", "glusterfs-builds"),
            pvc("exchange", "glusterfs-build-exchange"),
            { name: "runtime", emptyDir: {} },
            { name: "ram", emptyDir: { medium: "Memory", sizeLimit: "2Gi" } },
          ],
        },
      },
    },
  };
}
