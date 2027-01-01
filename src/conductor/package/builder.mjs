export default function resolvePackageBuilder({ lane, env }) {
  if (lane.format !== "rpm" || lane.distribution !== "epel10")
    throw new Error(`unsupported package lane: ${lane.format}/${lane.distribution}`);
  const builderImage = env("RPM_BUILDER_IMAGE", "");
  if (!/^ghcr\.io\/eliware\/glusterfs-el10-package-builder@sha256:[a-f0-9]{64}$/.test(builderImage))
    throw new Error("RPM_BUILDER_IMAGE must use the approved builder image with a SHA256 digest");
  return { builderImage };
}
