import path from "node:path";

export default async function collectDebArtifacts({ sourceDir, outputDir, list, copy }) {
  const parent = path.dirname(sourceDir);
  for (const file of await list(parent))
    if (file.endsWith(".deb")) await copy(path.join(parent, file), path.join(outputDir, file));
  const packages = (await list(outputDir)).filter((file) => file.endsWith(".deb"));
  if (!packages.length) throw new Error("no DEBs were produced in " + outputDir);
  return packages;
}
