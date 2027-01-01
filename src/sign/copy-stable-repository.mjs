import path from "node:path";
export default async function copyStableRepository({
  versionDir,
  stableDir,
  removePath,
  createDirectory,
  copy,
}) {
  if (path.resolve(versionDir) === path.resolve(stableDir)) return;
  await removePath(stableDir, { recursive: true, force: true });
  await createDirectory(stableDir, { recursive: true });
  await copy(versionDir, stableDir, { recursive: true });
}
