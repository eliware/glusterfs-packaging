export default function stageImage({ repoDir, environment }) {
  const pin = environment.RPM_BUILDER_IMAGE;
  if (
    !repoDir ||
    environment.CONDUCTOR_SMOKE_DISTRIBUTION !== "centos-stream-10" ||
    !/^ghcr\.io\/eliware\/glusterfs-el10-package-builder@sha256:[a-f0-9]{64}$/.test(pin)
  )
    throw new Error("Signed RPM checks require the pinned CentOS Stream 10 builder");
  return pin;
}
