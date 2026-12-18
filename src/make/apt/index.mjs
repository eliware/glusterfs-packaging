import path from "node:path";
import { copyFile, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { default as run } from "../../lib/run.mjs";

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
  const pool = path.join(repository, "pool/main/g/glusterfs");
  const binary = path.join(repository, "dists", suite, "main", `binary-${architecture}`);
  await createDirectory(pool, { recursive: true });
  await createDirectory(binary, { recursive: true });
  for (const file of await list(repository)) {
    if (!file.endsWith(".deb")) continue;
    await copy(path.join(repository, file), path.join(pool, file));
    await removePath(path.join(repository, file));
  }
  const packages = (
    await execute("dpkg-scanpackages", ["pool", "/dev/null"], {
      cwd: repository,
      capture: true,
    })
  ).stdout;
  const packagesFile = path.join(binary, "Packages");
  await write(packagesFile, packages);
  await execute("sh", [
    "-c",
    'gzip -9 -c -- "$1" > "$2"',
    "gzip",
    packagesFile,
    `${packagesFile}.gz`,
  ]);
  await execute("sh", ["-c", 'xz -9 -c -- "$1" > "$2"', "xz", packagesFile, `${packagesFile}.xz`]);
  return { binary, packagesFile };
}
