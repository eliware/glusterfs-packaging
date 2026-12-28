export default async function runInstalledPackageLifecycle({
  runInteractive,
  smokeMount,
  smokeBrickRoot,
}) {
  const lifecycle = `
set -Eeuo pipefail
export LANG=C
export SMOKE_BRICK_ROOT=${JSON.stringify(smokeBrickRoot)}
mkdir -p /run/gluster /var/log/gluster /var/lib/glusterd "$SMOKE_BRICK_ROOT" MOUNT_PATH
glusterd --no-daemon >/var/log/gluster/glusterd-smoke.log 2>&1 &
glusterd_pid=$!
cleanup() {
  set +e
  umount MOUNT_PATH 2>/dev/null
  gluster --mode=script volume stop smokevol 2>/dev/null
  gluster --mode=script volume delete smokevol 2>/dev/null
  rm -rf -- "$SMOKE_BRICK_ROOT"
  kill "$glusterd_pid" 2>/dev/null
  wait "$glusterd_pid" 2>/dev/null
}
trap cleanup EXIT
for attempt in $(seq 1 60); do
  if gluster volume info >/dev/null 2>&1; then break; fi
  if ! kill -0 "$glusterd_pid" 2>/dev/null; then
    cat /var/log/gluster/glusterd-smoke.log
    exit 1
  fi
  sleep 1
done
gluster volume info >/dev/null
gluster volume create smokevol "$HOSTNAME:$SMOKE_BRICK_ROOT" force
gluster volume start smokevol
gluster volume info smokevol
mount -t glusterfs -o backup-volfile-servers=localhost localhost:/smokevol MOUNT_PATH
test ! -e MOUNT_PATH/smoke.txt
printf 'first value\\n' >MOUNT_PATH/smoke.txt
test "$(cat MOUNT_PATH/smoke.txt)" = "first value"
printf 'updated value\\n' >MOUNT_PATH/smoke.txt
test "$(cat MOUNT_PATH/smoke.txt)" = "updated value"
rm MOUNT_PATH/smoke.txt
test ! -e MOUNT_PATH/smoke.txt
umount MOUNT_PATH
gluster --mode=script volume stop smokevol
gluster --mode=script volume delete smokevol
if gluster volume info smokevol >/dev/null 2>&1; then
  echo 'temporary smoke-test volume still exists' >&2
  exit 1
fi
kill "$glusterd_pid"
wait "$glusterd_pid" || true
trap - EXIT
`.trim();
  await runInteractive("bash", ["-euc", lifecycle.replaceAll("MOUNT_PATH", smokeMount)]);
}
