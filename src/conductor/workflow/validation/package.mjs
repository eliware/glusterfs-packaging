const required = (environment, name) => {
  const value = environment[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
};

export default function validateWorkflowPackage(environment) {
  const builderImage = required(environment, "BUILDER_IMAGE");
  if (environment.PACKAGE_FORMAT === "rpm" && environment.TARGET_OS !== "el10")
    throw new Error("RPM builds require TARGET_OS=el10");
  if (environment.PACKAGE_FORMAT === "deb" && !["debian", "ubuntu"].includes(environment.TARGET_OS))
    throw new Error("DEB builds require TARGET_OS=debian or TARGET_OS=ubuntu");
  if (!["rpm", "deb"].includes(environment.PACKAGE_FORMAT))
    throw new Error("PACKAGE_FORMAT must be rpm or deb");
  const expectedBuilder =
    environment.PACKAGE_FORMAT === "rpm"
      ? "ghcr.io/eliware/glusterfs-el10-package-builder@sha256:"
      : environment.TARGET_OS === "ubuntu"
        ? "ghcr.io/eliware/glusterfs-ubuntu-noble-package-builder@sha256:"
        : "ghcr.io/eliware/glusterfs-debian-bookworm-package-builder@sha256:";
  if (
    !builderImage.startsWith(expectedBuilder) ||
    !/^[a-f0-9]{64}$/.test(builderImage.slice(expectedBuilder.length))
  )
    throw new Error("BUILDER_IMAGE must use the approved builder image with a SHA256 digest");
  const upstreamCommit = required(environment, "SOURCE_COMMIT");
  const lane = required(environment, "LANE");
  if (!/^[a-f0-9]{40}$/.test(upstreamCommit))
    throw new Error("SOURCE_COMMIT must be a full commit SHA");
  return { builderImage, upstreamCommit, lane };
}
