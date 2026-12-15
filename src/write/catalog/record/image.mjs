export default function createImageRecord({
  args,
  settings,
  distribution,
  provenanceUrl,
  packageProvenanceUrl,
  containerValidation,
}) {
  const { imageReference, imageDigest } = settings;
  const imagePackageCandidate = args.get("package-candidate") || "";
  const imageBase = args.get("base-image") || "";
  const imageBaseDigest = args.get("base-image-digest") || "";
  const record = {
    repository: imageReference.split(":")[0],
    distribution,
    package_candidate: imagePackageCandidate,
    base_image: imageBase,
    exact_tag: imageReference ? imageReference.split(":").at(-1) : "",
    reference: imageReference,
    digest: imageDigest,
    aliases: (args.get("image-aliases") || "").split(",").filter(Boolean),
    base: {
      digest: imageBaseDigest || "unknown",
      short: imageBaseDigest.replace(/^sha256:/, "").slice(0, 8) || "unknown",
    },
    ...(provenanceUrl ? { provenance: { url: provenanceUrl } } : {}),
    ...(packageProvenanceUrl ? { package_provenance: { url: packageProvenanceUrl } } : {}),
  };
  if (!imageReference || !imageDigest.startsWith("sha256:"))
    throw new Error("image catalog record requires an immutable digest");
  if (!imagePackageCandidate || !imageBase || !imageBaseDigest)
    throw new Error("image catalog record requires package candidate and immutable base image");
  if (!provenanceUrl || !packageProvenanceUrl)
    throw new Error("image catalog record requires package and image provenance");
  if (!containerValidation) throw new Error("image catalog record requires container validation");
  return record;
}
