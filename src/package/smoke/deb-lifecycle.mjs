import buildGlusterLifecycleScript from "./lifecycle-script.mjs";

export default function buildDebSmokeLifecycle({ mountPath, brickPath }) {
  const packageSetup = [
    "export DEBIAN_FRONTEND=noninteractive",
    "test -s /repo/RPM-GPG-KEY-ELIWARE-GLUSTER.asc",
    "test -s /repo/dists/stable/InRelease",
    "printf 'deb [signed-by=/repo/RPM-GPG-KEY-ELIWARE-GLUSTER.asc] file:/repo stable main\\n' > /tmp/gluster.list",
    "opts=(-o Dir::Etc::sourcelist=/tmp/gluster.list -o Dir::Etc::sourceparts=- -o APT::Sandbox::User=root -o Dir::Cache::archives=/tmp/gluster-cache -o Dir::State::lists=/tmp/gluster-lists)",
    "mkdir -p /tmp/gluster-cache/partial /tmp/gluster-lists/partial",
    'apt-get "${opts[@]}" update --error-on=any',
    'apt-get "${opts[@]}" install -y --no-install-recommends glusterfs-server glusterfs-client glusterfs-cli',
    "dpkg-query -W glusterfs-server glusterfs-client glusterfs-cli",
    "glusterd --version",
  ].join("\n");
  return buildGlusterLifecycleScript({ packageSetup, mountPath, brickPath });
}
