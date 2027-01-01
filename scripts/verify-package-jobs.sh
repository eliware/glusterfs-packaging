#!/bin/bash
set -euo pipefail
guard=$(node --input-type=module <<'JS'
import manifest from "./src/conductor/package/jobs/manifest.mjs";
const job = manifest({
  expectedSource: "fixture:/volume",
  lane: {id: "epel10-stable", distribution: "epel10"},
  fields: {channel: "stable", conductor_run_id: "1"},
  requestId: "1", attempt: 1, buildArgs: [],
});
process.stdout.write(job.spec.template.spec.containers[0].command[2]);
JS
)
image=${1:?Specify a pinned RPM builder}
[[ $image =~ ^ghcr.io/eliware/glusterfs-el10-package-builder@sha256:[a-f0-9]{64}$ ]]
format=rpm
  docker run --pull=never --rm --network none --user 10001 --read-only --cap-drop ALL \
    --tmpfs /workspace:rw,exec,size=2g --tmpfs /lane:rw,size=128m --tmpfs /exchange:rw,size=128m \
    --tmpfs /tmp:rw,exec --tmpfs /var/tmp:rw,exec \
    -v "$PWD/containers:/fixture/containers:ro" -v "$PWD/src:/fixture/src:ro" \
    -v "$PWD/bin:/fixture/bin:ro" -v "$PWD/test-fixtures/package-workspace.sh:/check.sh:ro" \
    -e GLUSTER_EXPECTED_SOURCE=fixture:/volume -e GLUSTER_RUN_ID=1 -e REQUEST_ID=1 -e ATTEMPT=1 \
    -e LANE=epel10-stable -e JOB_UID=test -e POD_UID=test -e IDENTITY="$(printf '%064d' 0)" \
    -e GUARD="$guard" -e PACKAGE_FORMAT="$format" -e TARGET_OS=epel10 \
    --entrypoint bash "$image" /check.sh
