#!/bin/bash
set -Eeuo pipefail
[[ "$PACKAGE_FORMAT" == rpm && "$TARGET_OS" == epel10 ]]
umask 022
cd /workspace
export HOME=/workspace/home TMPDIR=/workspace/tmp CCACHE_DIR=/workspace/ccache
export SOURCE_DIR=/workspace/source SOURCE_PREPARED=1 WORKSPACE_ROOT=/workspace
export SELINUX_SOURCE_DIR=/workspace/selinux-source STABLE_DIR=/workspace/stable
export OUTPUT_DIR=/workspace/output PACKAGE_VERSION_OVERRIDE="$PACKAGE_VERSION"
export CCACHE_MAXSIZE=512Mi JOBS=4
mkdir "$HOME" "$TMPDIR" "$CCACHE_DIR" "$OUTPUT_DIR" checkout
old=
if [[ -L /lane/current ]]; then
  old=$(readlink /lane/current)
  [[ "$old" =~ ^gen-[0-9]+-[0-9]+$ && -d /lane/$old && ! -L /lane/$old ]]
  rsync -a --stats "/lane/$old/checkout/" checkout/
  if [[ $(cat "/lane/$old/builder") == "$BUILDER_IMAGE" ]]; then
    rsync -a --stats "/lane/$old/ccache/" ccache/
  fi
else
  test ! -e /lane/current
  git init checkout
fi
upstream=https://github.com/gluster/glusterfs.git
git -C checkout config remote.origin.url "$upstream"
if [[ $(git -C checkout rev-parse --verify HEAD 2>/dev/null || :) != "$SOURCE_COMMIT" ]]; then
  git -C checkout fetch --no-tags --depth=1 "$upstream" "$SOURCE_COMMIT"
  git -C checkout checkout -f --detach "$SOURCE_COMMIT"
fi
git -C checkout clean -fdx
test "$(git -C checkout rev-parse HEAD)" = "$SOURCE_COMMIT"
git -C checkout worktree add --detach "$SOURCE_DIR" HEAD
ccache -z
export SOURCE_MAIN_DIR=/workspace/checkout
export BUILD_CONFIG=/workspace/tools/config/el10-x86_64.env
node tools/bin/build-rpms.mjs
createrepo_c --update "$OUTPUT_DIR"
(cd "$OUTPUT_DIR" && find . -maxdepth 1 -name '*.rpm' -printf '%f\0' | sort -z | xargs -0 -r sha256sum > SHA256SUMS)
test -s "$OUTPUT_DIR/SHA256SUMS"
test -s "$OUTPUT_DIR/repodata/repomd.xml"
ccache -c
ccache -s
git -C checkout worktree remove --force "$SOURCE_DIR"
test "$(git -C checkout rev-parse HEAD)" = "$SOURCE_COMMIT"
test -z "$(git -C checkout status --porcelain)"
test -z "$(find output ! -type f ! -type d -print -quit)"
(cd output && find . -type f -print0 | sort -z | xargs -0 sha256sum > ../hashes)
verify_storage
mkdir /exchange/packages
rsync -a --stats output/ /exchange/packages/
(cd /exchange/packages && sha256sum --check --quiet /workspace/hashes)
verify_storage
bash tools/containers/save-workspace.sh "$old"
df -B1 /workspace
cat /sys/fs/cgroup/memory.peak || true
verify_storage
cp hashes /exchange/hashes
printf '%s\n' "$JOB_UID" "$POD_UID" "$IDENTITY" > /exchange/complete.tmp
mv /exchange/complete.tmp /exchange/complete
