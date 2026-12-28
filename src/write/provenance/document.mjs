export default function createProvenanceDocument({
  record,
  files,
  createHash,
  addMetadataVersion,
  now,
}) {
  const checksums = `${files.map((file) => `${file.sha256}  ${file.path}`).join("\n")}\n`;
  const checksumHash = createHash("sha256").update(checksums).digest("hex");
  const generated = now()
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z");
  const provenance = addMetadataVersion({
    schema: 1,
    generated,
    record,
    files,
    checksums_sha256: checksumHash,
  });
  return { checksums, provenance };
}
