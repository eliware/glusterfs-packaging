import copyStableRepository from "../copy-stable-repository.mjs";
import exportSigningKey from "./publication/export-key.mjs";

export default async function publishSignedRepository({
  key,
  versionDir,
  stableDir,
  root,
  environment,
  execute,
  createDirectory,
  removePath,
  copy,
  write,
}) {
  await copyStableRepository({ versionDir, stableDir, removePath, createDirectory, copy });
  await exportSigningKey({ key, environment, execute, createDirectory, write, root });
}
