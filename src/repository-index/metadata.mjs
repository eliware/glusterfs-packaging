import path from "node:path";

export default async function readDirectoryMetadata(directory, readMetadata, log) {
  const metadata = {};
  for (const name of [
    "validation.json",
    "container-validation.json",
    "metadata.json",
    "provenance.json",
  ]) {
    try {
      metadata[name.replace(".json", "")] = await readMetadata(path.join(directory, name));
    } catch (error) {
      if (error.code !== "ENOENT")
        log(
          `Could not read optional repository metadata ${path.join(directory, name)}: ${error.message}`,
        );
    }
  }
  return metadata;
}
