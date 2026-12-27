#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import recordRpmContainerSmokeRun from "../src/package/smoke/container/rpm-runner.mjs";
import runContainerProcess from "../src/package/smoke/container/process.mjs";

const smokeMount = "/" + ["tmp", "gluster-smoke"].join("/");
const smokeBrick = "/" + ["var", "lib", "gluster", "smoke-brick"].join("/");
const image = process.env.IMAGE_TAG;
const resultFile = process.env.CONTAINER_VALIDATION_FILE || "validation.json";
const distribution = process.env.IMAGE_DISTRIBUTION || "centos-stream";
const conductorRunId = process.env.CONDUCTOR_RUN_ID;
if (!image) throw new Error("IMAGE_TAG is required");
if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");

const coreScript = [
  "set -euo pipefail",
  "rpm -q glusterfs glusterfs-server glusterfs-selinux",
  "gluster --version",
  "mkdir -p /var/lib/gluster/smoke-brick MOUNT_PATH",
  "glusterd --no-daemon --pid-file=/run/glusterd-smoke.pid >/tmp/glusterd-smoke.log 2>&1 &",
  "daemon=$!",
  "trap 'kill $daemon 2>/dev/null || true' EXIT",
  'ready=0; for attempt in $(seq 1 30); do gluster --mode=script volume info >/dev/null 2>&1 && ready=1 && break; sleep 1; done; test "$ready" = 1',
  "gluster --mode=script volume create smoke $HOSTNAME:%BRICK_PATH% force",
  "gluster --mode=script volume start smoke",
  "mount -t glusterfs -o backup-volfile-servers=localhost localhost:/smoke MOUNT_PATH",
  "printf 'container-smoke\\n' >MOUNT_PATH/check",
  "grep -Fx 'container-smoke' MOUNT_PATH/check",
  "printf 'updated\\n' >MOUNT_PATH/check",
  "grep -Fx 'updated' MOUNT_PATH/check",
  "rm -f MOUNT_PATH/check",
  "umount MOUNT_PATH",
  "gluster --mode=script volume stop smoke",
  "gluster --mode=script volume delete smoke",
].join("\n");
const core = await runContainerProcess({
  runtime: process.env.CONTAINER_RUNTIME || "docker",
  image,
  shellArgs: ["-lc"],
  script: coreScript.replaceAll("MOUNT_PATH", smokeMount).replaceAll("%BRICK_PATH%", smokeBrick),
});
await recordRpmContainerSmokeRun({
  code: core.code,
  stdout: core.stdout,
  stderr: core.stderr,
  runId: conductorRunId,
  resultFile,
  distribution,
  write: writeFile,
  log: console.log,
  setExitCode: (code) => {
    process.exitCode = code;
  },
});
