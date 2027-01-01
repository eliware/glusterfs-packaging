#!/bin/bash
set -Eeuo pipefail
[[ "$PACKAGE_FORMAT" == rpm && "$TARGET_OS" == epel10 ]]
umask 022
cd /workspace/build
export HOME=/workspace/build/home TMPDIR=/workspace/build/tmp CCACHE_DIR=/workspace/build/ccache
export SOURCE_DIR=/workspace/build/source SOURCE_PREPARED=1 WORKSPACE_ROOT=/workspace/build
export SELINUX_SOURCE_DIR=/workspace/build/selinux-source STABLE_DIR=/workspace/build/stable
export OUTPUT_DIR=/workspace/build/output PACKAGE_VERSION_OVERRIDE="$PACKAGE_VERSION"
export CCACHE_MAXSIZE=512Mi JOBS=4
mkdir -p "$HOME" "$TMPDIR" "$CCACHE_DIR" "$OUTPUT_DIR" checkout
if [[ ! -d checkout/.git ]]; then git init checkout; fi
upstream=https://github.com/gluster/glusterfs.git
git -C checkout config remote.origin.url "$upstream"
if [[ $(git -C checkout rev-parse --verify HEAD 2>/dev/null || :) != "$SOURCE_COMMIT" ]]; then
  git -C checkout fetch --no-tags --depth=1 "$upstream" "$SOURCE_COMMIT"
  git -C checkout checkout -f --detach "$SOURCE_COMMIT"
fi
git -C checkout reset --hard HEAD
git -C checkout clean -fdx
test "$(git -C checkout rev-parse HEAD)" = "$SOURCE_COMMIT"
git -C checkout worktree add --detach "$SOURCE_DIR" HEAD
ccache -z
export SOURCE_MAIN_DIR=/workspace/build/checkout
export BUILD_CONFIG=/app/config/el10-x86_64.env
node /app/bin/build-rpms.mjs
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
