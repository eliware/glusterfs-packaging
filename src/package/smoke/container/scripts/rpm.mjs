export default function createRpmSmokeScript({ smokeMount, smokeBrick }) {
  return [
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
  ]
    .join("\n")
    .replaceAll("MOUNT_PATH", smokeMount)
    .replaceAll("%BRICK_PATH%", smokeBrick);
}
