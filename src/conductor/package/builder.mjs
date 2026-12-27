export default function resolvePackageBuilder({ lane, env }) {
  const supportedDistribution =
    (lane.format === "rpm" && lane.distribution === "epel10") ||
    (lane.format === "deb" && ["debian", "ubuntu"].includes(lane.distribution));
  if (!supportedDistribution)
    throw new Error(`unsupported package lane: ${lane.format}/${lane.distribution}`);
  const workflow = lane.format === "rpm" ? "rpm-package-build.yml" : "deb-package-build.yml";
  const builderImageVariable =
    lane.format === "rpm"
      ? "RPM_BUILDER_IMAGE"
      : lane.distribution === "ubuntu"
        ? "UBUNTU_BUILDER_IMAGE"
        : "DEBIAN_BUILDER_IMAGE";
  const builderImage = env(builderImageVariable, "");
  const expectedBuilder =
    lane.format === "rpm"
      ? "ghcr.io/eliware/glusterfs-el10-package-builder@sha256:"
      : lane.distribution === "ubuntu"
        ? "ghcr.io/eliware/glusterfs-ubuntu-noble-package-builder@sha256:"
        : "ghcr.io/eliware/glusterfs-debian-bookworm-package-builder@sha256:";
  if (!new RegExp(`^${expectedBuilder.replaceAll(".", "\\.")}[a-f0-9]{64}$`).test(builderImage))
    throw new Error(
      `${builderImageVariable} must use the approved builder image with a SHA256 digest`,
    );
  return { workflow, builderImage };
}
