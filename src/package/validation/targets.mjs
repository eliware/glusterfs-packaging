export default function packageSmoke2Targets(lane) {
  return lane.format === "rpm"
    ? ["centos-stream-10", "rocky-10", "almalinux-10", "oracle-linux-10"]
    : [lane.distribution === "debian" ? "debian-bookworm" : "ubuntu-noble"];
}
