export default async function readPackageValidation({ validationFile, readFile }) {
  try {
    return JSON.parse(await readFile(validationFile, "utf8"));
  } catch {
    return null;
  }
}
