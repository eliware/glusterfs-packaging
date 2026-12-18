import path from "node:path";
import { default as exists } from "../../lib/exists.mjs";
import { readdir } from "node:fs/promises";

export default async function findAptReleaseFiles({
  root,
  releaseVersion = "11.2",
  has = exists,
  list = readdir,
}) {
  const files = [];
  for (const distribution of await list(root)) {
    const distributionRoot = path.join(root, distribution);
    for (const suite of await list(distributionRoot)) {
      const suiteRoot = path.join(distributionRoot, suite);
      for (const architecture of await list(suiteRoot)) {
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
