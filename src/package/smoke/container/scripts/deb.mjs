export default function createDebSmokeScript({ smokeMount, smokeBrick }) {
  return `
set -Eeuo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends procps
dpkg-query --show glusterfs-client glusterfs-server
gluster --version
mkdir -p /run/gluster /var/log/gluster /var/lib/gluster/smoke-brick MOUNT_PATH
glusterd --no-daemon >/var/log/gluster/glusterd-smoke.log 2>&1 &
daemon=$!
cleanup() { set +e; umount MOUNT_PATH 2>/dev/null; gluster --mode=script volume stop smoke 2>/dev/null; gluster --mode=script volume delete smoke 2>/dev/null; kill $daemon 2>/dev/null; wait $daemon 2>/dev/null; }
trap cleanup EXIT
ready=0; for attempt in $(seq 1 60); do gluster volume info >/dev/null 2>&1 && ready=1 && break; kill -0 $daemon 2>/dev/null || { cat /var/log/gluster/glusterd-smoke.log; exit 1; }; sleep 1; done; test "$ready" = 1
gluster volume create smoke "$HOSTNAME:%BRICK_PATH%" force
gluster volume start smoke
mount -t glusterfs -o backup-volfile-servers=localhost localhost:/smoke MOUNT_PATH
printf 'first value\\n' >MOUNT_PATH/check
test "$(cat MOUNT_PATH/check)" = 'first value'
printf 'updated value\\n' >MOUNT_PATH/check
test "$(cat MOUNT_PATH/check)" = 'updated value'
rm MOUNT_PATH/check
umount MOUNT_PATH
gluster --mode=script volume stop smoke
gluster --mode=script volume delete smoke
`
    .replaceAll("MOUNT_PATH", smokeMount)
    .replaceAll("%BRICK_PATH%", smokeBrick);
}
