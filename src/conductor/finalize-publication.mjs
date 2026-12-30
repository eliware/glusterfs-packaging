import path from "node:path";
import verifyCoverage from "./finalize-publication/coverage.mjs";
export default async function finalizePublication({
  publicationRoot,
  generation,
  processEnv,
  generateIndex,
  writeManifest,
  executeInteractive,
  read,
  readDir,
  inspect,
  remove,
  signal,
  log,
}) {
  if (!publicationRoot || !generation)
    throw new Error("final repository signing requires a root and generation");
  const manifestFile = path.join(publicationRoot, "metadata/release-manifest.json");
  const signatureFile = `${manifestFile}.asc`;
  await remove(signatureFile, { force: true });
  if (signal.aborted) throw signal.reason || new Error("Conductor run was cancelled");
  await generateIndex(publicationRoot);
  if (signal.aborted) throw signal.reason || new Error("Conductor run was cancelled");
  await writeManifest(publicationRoot, generation, {
    environment: processEnv,
    readEnv: (name, fallback = "") => processEnv[name] || fallback,
    executeInteractive,
    log,
    warn: log,
  });
  if (signal.aborted) throw signal.reason || new Error("Conductor run was cancelled");
  await executeInteractive("gpg", ["--batch", "--verify", signatureFile, manifestFile], {
    env: processEnv,
    signal,
    silent: true,
  });
  return verifyCoverage({ publicationRoot, generation, manifestFile, read, readDir, inspect });
}
