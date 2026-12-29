import buildGlusterLifecycleScript from "./lifecycle-script.mjs";

export default function buildRpmSmokeLifecycle({ mountPath, brickPath, selinuxCheck, gpgCheck }) {
  const packageSetup = [
    "export LANG=C",
    ...(gpgCheck === "1" ? ["rpm --import /repo/RPM-GPG-KEY-ELIWARE-GLUSTER"] : []),
    "dnf -y --disablerepo='*' --setopt=install_weak_deps=False --repofrompath=eliware-glusterfs,file:///repo \\",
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
