import path from "node:path";
import { copyFile, mkdir, readdir, rm } from "node:fs/promises";

export default async function stageAptPackagePool({
  repository,
  copy = copyFile,
  createDirectory = mkdir,
  list = readdir,
  removePath = rm,
}) {
  const pool = path.join(repository, "pool/main/g/glusterfs");
  await createDirectory(pool, { recursive: true });
  for (const file of await list(repository)) {
    if (!file.endsWith(".deb")) continue;
    await copy(path.join(repository, file), path.join(pool, file));
    await removePath(path.join(repository, file));
  }
  return pool;
}
