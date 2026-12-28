import path from "node:path";
import createCatalogValidation from "./reconcile-catalog/validation.mjs";
import catalogNeedsRepair from "./reconcile-catalog/needs-repair.mjs";
import loadCatalogReconciliationInputs from "./reconcile-catalog/inputs.mjs";

export default async function reconcileCatalog({
  publicationRoot,
  metadataVersion,
  readFile,
  atomicWrite,
  log,
}) {
  const validations = await loadCatalogReconciliationInputs({ publicationRoot, readFile, log });
  if (!validations) return false;
  const validation = createCatalogValidation({ validations, metadataVersion });
  const catalogPath = path.join(publicationRoot, "metadata/catalog.json");
  const stablePath = path.join(publicationRoot, "metadata/stable.json");
  const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
  const stable = JSON.parse(await readFile(stablePath, "utf8"));
  if (!catalogNeedsRepair({ catalog, stable, validation })) {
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
  log("catalog validation repaired", `${validation.distributions.length} distributions`);
  return true;
}
