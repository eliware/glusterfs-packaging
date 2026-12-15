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
    ...(gpgCheck === "1" ? ["rpm --import /repo/RPM-GPG-KEY-ELIWARE-GLUSTER"] : []),
    "dnf -y --repofrompath=eliware-glusterfs,file:///repo \\",
    ...(gpgCheck === "1"
      ? ["  --setopt=eliware-glusterfs.gpgkey=file:///repo/RPM-GPG-KEY-ELIWARE-GLUSTER \\"]
      : []),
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
