#!/bin/bash
set -euo pipefail
guard=$(node --input-type=module <<'JS'
import manifest from "./src/conductor/package/jobs/manifest.mjs";
const job = manifest({
  expectedSource: "fixture:/volume",
  lane: {id: "debian-stable", distribution: "debian"},
  fields: {channel: "stable", conductor_run_id: "1"},
  requestId: "1", attempt: 1, buildArgs: [],
});
process.stdout.write(job.spec.template.spec.containers[0].command[2]);
JS
)
for target in el10 debian-bookworm ubuntu-noble; do
  image="ghcr.io/eliware/glusterfs-$target-package-builder:${1:?Specify a local builder version}"
  format=deb
  if [[ "$target" == el10 ]]; then format=rpm; fi
  docker run --pull=never --rm --network none --user 10001 --read-only --cap-drop ALL \
    --tmpfs /workspace:rw,exec,size=2g --tmpfs /lane:rw,size=128m --tmpfs /exchange:rw,size=128m \
    --tmpfs /tmp:rw,exec --tmpfs /var/tmp:rw,exec \
    -v "$PWD/containers:/fixture/containers:ro" -v "$PWD/src:/fixture/src:ro" \
    -v "$PWD/bin:/fixture/bin:ro" -v "$PWD/test-fixtures/package-workspace.sh:/check.sh:ro" \
    -e GLUSTER_EXPECTED_SOURCE=fixture:/volume -e GLUSTER_RUN_ID=1 -e REQUEST_ID=1 -e ATTEMPT=1 \
    -e LANE=debian-stable -e JOB_UID=test -e POD_UID=test -e IDENTITY="$(printf '%064d' 0)" \
    -e GUARD="$guard" -e PACKAGE_FORMAT="$format" -e TARGET_OS="${target%%-*}" \
    --entrypoint bash "$image" /check.sh
done
