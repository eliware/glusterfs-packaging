import path from "node:path";

export default async function persistProvenance({
  outputDir,
  checksums,
  provenance,
  createDir,
  writeFile,
  sign,
  readEnv,
  environment,
  executeInteractive,
  warn,
}) {
  await createDir(outputDir, { recursive: true });
  await writeFile(path.join(outputDir, "checksums.sha256"), checksums);
  const provenanceFile = path.join(outputDir, "provenance.json");
  await writeFile(provenanceFile, `${JSON.stringify(provenance, null, 2)}\n`);
  await sign({ readEnv, environment, executeInteractive, provenanceFile, warn });
}
