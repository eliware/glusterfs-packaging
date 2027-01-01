export default function buildRpmSmokeLifecycle({ fingerprint }) {
  if (!/^[A-F0-9]{40}$/.test(fingerprint)) throw new Error("Expected an RPM signing fingerprint");
  return `set -euo pipefail
export LANG=C
root=$(mktemp -d /scratch/dnf.XXXXXXXX)
export GNUPGHOME="$root/keys"
mkdir -m 700 "$GNUPGHOME"
cd /repo
key=/repo/RPM-GPG-KEY-ELIWARE-GLUSTER
test "$(gpg --batch --show-keys --with-colons "$key" | awk -F: '$1=="pub"{primary=1} $1=="fpr"&&primary{print $10;primary=0}')" = "${fingerprint}"
gpg --batch --import "$key"
gpg --verify SHA256SUMS.asc SHA256SUMS
gpg --verify repodata/repomd.xml.asc repodata/repomd.xml
sha256sum --strict -c SHA256SUMS
packages=(glusterfs glusterfs-cli glusterfs-fuse glusterfs-server glusterfs-selinux)
dnf_args=(-y --installroot="$root/system" --releasever=10 --setopt=varsdir=/etc/dnf/vars --setopt=reposdir=/etc/yum.repos.d --setopt=install_weak_deps=False
 --disablerepo='*' --repofrompath=staged,file:///repo --enablerepo=baseos,appstream,crb,epel,staged
 --setopt=staged.gpgcheck=1 --setopt=staged.repo_gpgcheck=1 --setopt=staged.gpgkey=file://"$key"
 --setopt=staged.priority=1)
dnf "\${dnf_args[@]}" --refresh install "\${packages[@]}"
for package in "\${packages[@]}"; do
 installed=$(rpm --root "$root/system" -q --qf '%{NAME}-%{VERSION}-%{RELEASE}.%{ARCH}' "$package")
 test -f "/repo/$installed.rpm"
 echo "$installed"
done
chroot "$root/system" /usr/sbin/gluster --version
chroot "$root/system" /usr/sbin/glusterd --version
dnf "\${dnf_args[@]}" check-update "\${packages[@]}"`;
}
