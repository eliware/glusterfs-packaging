import buildGlusterLifecycleScript from "./lifecycle-script.mjs";

export default function buildDebSmokeLifecycle({ mountPath, brickPath }) {
  const packageSetup = [
    "export DEBIAN_FRONTEND=noninteractive",
    "apt-get update",
    "apt-get install -y --no-install-recommends ca-certificates procps",
    "if [ -f /repo/dists/stable/main/binary-amd64/Packages ]; then",
    "  if [ -f /repo/RPM-GPG-KEY-ELIWARE-GLUSTER.asc ]; then",
    "    printf 'deb [signed-by=/repo/RPM-GPG-KEY-ELIWARE-GLUSTER.asc] file:/repo stable main\\n' > /etc/apt/sources.list.d/eliware-gluster.list",
    "  else",
    "    printf 'deb [trusted=yes] file:/repo stable main\\n' > /etc/apt/sources.list.d/eliware-gluster.list",
    "  fi",
    "  apt-get update",
    "  apt-get install -y glusterfs-server glusterfs-client glusterfs-cli",
    "else",
    "  mapfile -t packages < <(find /repo -type f -name '*.deb' -print)",
    "  ((${#packages[@]} > 0))",
    '  apt-get install -y "${packages[@]}"',
    "fi",
    "dpkg-query -W glusterfs-server glusterfs-client glusterfs-cli",
    "glusterd --version",
  ].join("\n");
  return buildGlusterLifecycleScript({ packageSetup, mountPath, brickPath });
}
