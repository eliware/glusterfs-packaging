import path from "node:path";
import { default as exists } from "../../lib/exists.mjs";
import { readdir } from "node:fs/promises";

async function listDirectories(list, directory) {
  try {
    return await list(directory);
  } catch (error) {
    if (error.code === "ENOTDIR") return [];
    throw error;
  }
}

export default async function findAptReleaseFiles({
  root,
  releaseVersion = "11.2",
  has = exists,
  list = readdir,
}) {
  const files = [];
  for (const distribution of await list(root)) {
    const distributionRoot = path.join(root, distribution);
    for (const suite of await listDirectories(list, distributionRoot)) {
      const suiteRoot = path.join(distributionRoot, suite);
      for (const architecture of await listDirectories(list, suiteRoot)) {
        const releaseFile = path.join(
          suiteRoot,
          architecture,
          releaseVersion,
          "dists/stable/Release",
        );
        if (await has(releaseFile)) files.push(releaseFile);
      }
    }
  }
  return files;
}
