import buildGlusterLifecycleScript from "./lifecycle-script.mjs";

export default function buildRpmSmokeLifecycle({
  mountPath,
  brickPath,
  repositorySetup,
  selinuxCheck,
  gpgCheck,
}) {
  const packageSetup = [
    "export LANG=C",
    "dnf -y install dnf-plugins-core",
    repositorySetup,
    "dnf -y --repofrompath=eliware-glusterfs,file:///repo \\",
    `  --setopt=eliware-glusterfs.gpgcheck=${gpgCheck} \\`,
    `  --setopt=eliware-glusterfs.repo_gpgcheck=${gpgCheck} \\`,
    "  --enablerepo=eliware-glusterfs \\",
    "  install glusterfs glusterfs-cli glusterfs-fuse glusterfs-server glusterfs-selinux",
    "rpm -q glusterfs glusterfs-cli glusterfs-fuse glusterfs-server glusterfs-selinux",
    "glusterd --version",
    selinuxCheck,
  ].join("\n");
  return buildGlusterLifecycleScript({ packageSetup, mountPath, brickPath });
}
