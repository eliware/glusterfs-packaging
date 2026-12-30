#!/bin/bash
# Run only inside a disposable builder with isolated memory mounts.
set -euo pipefail
if bash -c "$GUARD" 2>/tmp/rejection; then exit 1; fi
grep -F "Gluster mount identity mismatch at /lane" /tmp/rejection
for dir in /workspace /exchange /lane; do
  test "$(stat -f -c %T "$dir")" = tmpfs
  test -z "$(ls -A "$dir")"
done
export ATTEMPT=1 JOB_UID=test-job POD_UID=test-pod IDENTITY=test BUILDER_IMAGE=fixture
export PACKAGE_VERSION=1.0 DEB_SUITE=stable
git init -q /tmp/source
echo 'int gluster(void) {return 42;}' > /tmp/source/sample.c
git -C /tmp/source add sample.c
git -C /tmp/source -c user.email=test@example.invalid -c user.name=fixture commit -qm seed
SOURCE_COMMIT=$(git -C /tmp/source rev-parse HEAD)
export SOURCE_COMMIT GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=url.file:///tmp/source.insteadOf
export GIT_CONFIG_VALUE_0=https://github.com/gluster/glusterfs.git
# Replace the full upstream compilation with a tiny compiled object.
node() {
  if [[ $1 == tools/bin/make-apt-repository.mjs ]]; then command node "$@"; return; fi
  ccache gcc -c source/sample.c -o sample.o
  if [[ $PACKAGE_FORMAT == rpm ]]; then
    cat > sample.spec <<'SPEC'
Name: glusterfs
Version: 1.0
Release: 0.0.el10
Summary: Test package
License: MIT
%description
Test package
%install
mkdir -p %{buildroot}/usr/lib
cp /workspace/sample.o %{buildroot}/usr/lib/
%files
/usr/lib/sample.o
SPEC
    rpmbuild --define '_topdir /workspace/rpm' -bb sample.spec
    cp rpm/RPMS/x86_64/glusterfs-*.rpm output/
  else
    mkdir -p deb/DEBIAN deb/usr/lib
    cp sample.o deb/usr/lib/
    printf 'Package: glusterfs\nVersion: 1.0\nArchitecture: amd64\nMaintainer: Test <test@example.invalid>\nDescription: Test package\n' > deb/DEBIAN/control
    dpkg-deb --root-owner-group --build deb output/glusterfs_1.0_amd64.deb
  fi
}
verify_storage() { test "$(stat -f -c %T /lane)" = tmpfs && test "$(stat -f -c %T /exchange)" = tmpfs; }
export -f node verify_storage
cd /workspace
for REQUEST_ID in 1 2; do
  export REQUEST_ID
  ln -s /fixture tools
  bash tools/containers/package-job.sh
  test "$(readlink /lane/current)" = "gen-$REQUEST_ID-1"
  test "$(tail -1 /exchange/complete)" = test
  if [[ $REQUEST_ID == 1 ]]; then
    find /workspace /exchange -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
  fi
done
test /lane/gen-1-1/checkout/sample.c -ef /lane/gen-2-1/checkout/sample.c
CCACHE_DIR=/workspace/ccache ccache --print-stats | awk '/^direct_cache_hit|^preprocessed_cache_hit/ {hits+=$2} END {exit hits<1}'
for step in before after; do
  mv() {
    if [[ $step == after ]]; then command mv "$@"; fi
    return 77
  }
  export -f mv
  export step
  if [[ $step == before ]]; then export REQUEST_ID=3; else export REQUEST_ID=4; fi
  bash tools/containers/save-workspace.sh gen-2-1 && exit 1 || test "$?" = 77
  expected=gen-2-1
  if [[ $step == after ]]; then expected=gen-4-1; fi
  test "$(readlink /lane/current)" = "$expected"
  test -d /lane/current/ccache
  test -f /lane/current/checkout/sample.c
done
echo "Verified cold and warm package builds and atomic recovery."
