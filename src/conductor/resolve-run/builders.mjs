export default function assignLaneBuilders(lanes, env) {
  for (const lane of lanes) {
    const variable =
      lane.format === "rpm"
        ? "RPM_BUILDER_IMAGE"
        : lane.distribution === "ubuntu"
          ? "UBUNTU_BUILDER_IMAGE"
          : "DEBIAN_BUILDER_IMAGE";
    lane.builderImage = env(variable, "");
  }
  return lanes;
}
