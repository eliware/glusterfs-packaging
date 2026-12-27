import path from "node:path";
import { copyFile, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { default as run } from "../../lib/run.mjs";
import compressAptPackageIndex from "./compress-index.mjs";
import stageAptPackagePool from "./package-pool.mjs";

export default async function buildAptPackageIndex({
  repository,
  suite,
  architecture,
  copy = copyFile,
  createDirectory = mkdir,
  list = readdir,
  removePath = rm,
  execute = run,
  write = writeFile,
}) {
  const binary = path.join(repository, "dists", suite, "main", `binary-${architecture}`);
  await stageAptPackagePool({ repository, copy, createDirectory, list, removePath });
  await createDirectory(binary, { recursive: true });
  const packages = (
    await execute("dpkg-scanpackages", ["pool", "/dev/null"], {
      cwd: repository,
      capture: true,
    })
  ).stdout;
  const packagesFile = path.join(binary, "Packages");
  await write(packagesFile, packages);
  await compressAptPackageIndex({ packagesFile, execute });
  return { binary, packagesFile };
}
