import path from "node:path";

export default async function reconcileCatalog({
  publicationRoot,
  metadataVersion,
  readFile,
  atomicWrite,
  log,
}) {
  const validationPaths = [
    "el10/x86_64/stable/validation.json",
    "debian/bookworm/amd64/stable/validation.json",
    "ubuntu/noble/amd64/stable/validation.json",
  ].map((relative) => path.join(publicationRoot, relative));
  const validations = [];
  for (const file of validationPaths) {
    try {
      validations.push(JSON.parse(await readFile(file, "utf8")));
    } catch {
      log("catalog reconciliation deferred", `missing ${file}`);
      return false;
    }
  }
  const distributions = Array.from(
    new Map(
      validations
        .flatMap((validation) => validation.distributions || [])
        .map((distribution) => [distribution.id, distribution]),
    ).values(),
  );
  const passed = validations.every(
    (validation) =>
      validation.repository_integrity?.status === "passed" &&
      validation.provenance_verification?.status === "passed" &&
      (validation.distributions || []).every(
        (distribution) => distribution.package_core?.status === "passed",
      ),
  );
  const validation = {
    metadata_version: metadataVersion,
    generated: new Date().toISOString(),
    package_format: "multi-platform",
    repository_integrity: {
      status: passed ? "passed" : "failed",
      detail: "stable RPM and DEB repository validations reconciled",
    },
    provenance_verification: {
      status: passed ? "passed" : "failed",
      detail: "stable RPM and DEB provenance validations reconciled",
    },
    distributions,
  };
  const catalogPath = path.join(publicationRoot, "metadata/catalog.json");
  const stablePath = path.join(publicationRoot, "metadata/stable.json");
  const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
  const stable = JSON.parse(await readFile(stablePath, "utf8"));
  const withoutGenerated = (value) => {
    if (!value) return null;
    const copy = JSON.parse(JSON.stringify(value));
    delete copy.generated;
    return copy;
  };
  if (
    JSON.stringify(withoutGenerated(stable.validation)) ===
      JSON.stringify(withoutGenerated(validation)) &&
    JSON.stringify(withoutGenerated(catalog.stable?.validation)) ===
      JSON.stringify(withoutGenerated(validation))
  ) {
    log("catalog validation current");
    return false;
  }
  const updatedStable = {
    ...stable,
    validation,
    repository_integrity: validation.repository_integrity,
    provenance_verification: validation.provenance_verification,
  };
  const updatedCatalog = {
    ...catalog,
    generated: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    stable: updatedStable,
  };
  await atomicWrite(stablePath, `${JSON.stringify(updatedStable, null, 2)}\n`);
  await atomicWrite(catalogPath, `${JSON.stringify(updatedCatalog, null, 2)}\n`);
  log("catalog validation repaired", `${distributions.length} distributions`);
  return true;
}
