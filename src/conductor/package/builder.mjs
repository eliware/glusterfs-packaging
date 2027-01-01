export default function resolvePackageBuilder({ lane, env }) {
  if (lane.format !== "rpm" || lane.distribution !== "epel10")
    throw new Error(`unsupported package lane: ${lane.format}/${lane.distribution}`);
  const builderImage = env("CONDUCTOR_IMAGE", "");
  if (!/^ghcr\.io\/eliware\/glusterfs-packaging@sha256:[a-f0-9]{64}$/.test(builderImage))
    throw new Error("CONDUCTOR_IMAGE must use the approved conductor image with a SHA256 digest");
  return { builderImage };
}
