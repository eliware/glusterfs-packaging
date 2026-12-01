import path from "node:path";

export default async function collectRpmArtifacts({ directories, outputDir, list, copyFile }) {
  for (const directory of directories)
    for (const file of await list(directory))
      if (file.endsWith(".rpm"))
        await copyFile(path.join(directory, file), path.join(outputDir, file));
}
