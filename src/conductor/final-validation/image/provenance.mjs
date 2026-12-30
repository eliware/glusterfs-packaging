export default async function validateImageProvenance({
  lane,
  distribution,
  provenance,
  failure = false,
  publicationRoot,
  resolvePublicationFile,
  checkMetadata,
  failures,
}) {
  const kind = failure ? "image failure provenance" : "image provenance";
  if (!provenance) failures.push(`${lane.id}/${distribution}: missing ${kind}`);
  else
    return checkMetadata(
      resolvePublicationFile(publicationRoot, provenance),
      `${lane.id}/${distribution} ${kind}`,
      ["schema", "record", "files", "checksums_sha256"],
    );
}
