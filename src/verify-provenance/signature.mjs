import path from "node:path";

export default async function verifyProvenanceSignature({
  directory,
  provenanceFile = path.join(directory, "provenance.json"),
  stat,
  run,
  environment,
  warn,
}) {
  const signature = `${provenanceFile}.asc`;
  try {
    await stat(signature);
    await run("gpg", ["--batch", "--verify", signature, provenanceFile]);
  } catch (error) {
    if (
      environment.ALLOW_UNSIGNED_PROVENANCE === "1" &&
      environment.PROVENANCE_MODE === "development"
    )
      warn(`Signature verification skipped: ${error.message}`);
    else throw error;
  }
}
