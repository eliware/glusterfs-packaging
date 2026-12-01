export default async function copyStableRepository({
  versionDir,
  stableDir,
  removePath,
  createDirectory,
  copy,
}) {
  await removePath(stableDir, { recursive: true, force: true });
  await createDirectory(stableDir, { recursive: true });
  await copy(versionDir, stableDir, { recursive: true });
}
