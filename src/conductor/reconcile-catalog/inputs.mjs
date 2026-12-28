import path from "node:path";

const files = [
  "el10/x86_64/stable/validation.json",
  "debian/bookworm/amd64/stable/validation.json",
  "ubuntu/noble/amd64/stable/validation.json",
];

export default async function loadCatalogReconciliationInputs({ publicationRoot, readFile, log }) {
  const validations = [];
  for (const relative of files) {
    const file = path.join(publicationRoot, relative);
    try {
      validations.push(JSON.parse(await readFile(file, "utf8")));
    } catch {
      log("catalog reconciliation deferred", `missing ${file}`);
      return null;
    }
  }
  return validations;
}
