function imageUrl(image) {
  const repository = String(image || "")
    .replace(/^ghcr\.io\//, "")
    .split(":")[0];
  return repository
    ? `https://github.com/eliware/glusterfs-packaging/pkgs/container/${repository.split("/").at(-1)}`
    : "";
}

export default function imageRow(checkpoint, build) {
  const image = checkpoint.result || checkpoint;
  return {
    image: image.image || "unknown image",
    digest: image.digest || "",
    package_candidate: image.package_candidate || checkpoint.package_candidate || "",
    base_image: image.base_image || checkpoint.base_image || "",
    base_image_digest: image.base_image_digest || "",
    version: image.version || checkpoint.version || "unknown",
    channel: image.channel || build.channel || "unknown",
    url: imageUrl(image.image),
  };
}
