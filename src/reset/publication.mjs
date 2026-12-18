import removeChildren from "./children.mjs";
import { default as withMetadataVersion } from "../metadata/version/with-version.mjs";

export default async function restorePublication({
  publicationRoot,
  repoRoot,
  execPath,
  list,
  remove,
  makeDirectory,
  read,
  write,
  execute,
  copy,
}) {
  async function copySeedMetadata(source, destination) {
    const value = JSON.parse(await read(source, "utf8"));
    await write(destination, `${JSON.stringify(withMetadataVersion(value), null, 2)}\n`);
  }

  await removeChildren(`${publicationRoot}/.generations`, new Set(["seed"]), { list, remove });
  await makeDirectory(`${publicationRoot}/.generations/seed`, { recursive: true });
  await copySeedMetadata(
    `${repoRoot}/templates/generation.seed.json`,
    `${publicationRoot}/.generations/seed/generation.json`,
  );
  for (const name of ["el10", "debian", "ubuntu", "metadata"])
    await remove(`${publicationRoot}/${name}`, { recursive: true, force: true });
  await makeDirectory(`${publicationRoot}/metadata`, { recursive: true });
  await copySeedMetadata(
    `${repoRoot}/templates/catalog.seed.json`,
    `${publicationRoot}/metadata/catalog.json`,
  );
  await copySeedMetadata(
    `${repoRoot}/templates/active-generation.seed.json`,
    `${publicationRoot}/metadata/active-generation.json`,
  );
  await copySeedMetadata(
    `${repoRoot}/templates/conductor-state.seed.json`,
    `${publicationRoot}/metadata/conductor-state.json`,
  );
  await execute(execPath, [
    `${repoRoot}/bin/generate-repository-index.mjs`,
    "--root",
    publicationRoot,
  ]);
  await copy(`${repoRoot}/templates/glusterfs-el10.repo`, `${publicationRoot}/glusterfs-el10.repo`);
  await copy(
    `${repoRoot}/artifacts/keys/RPM-GPG-KEY-ELIWARE-GLUSTER`,
    `${publicationRoot}/keys/RPM-GPG-KEY-ELIWARE-GLUSTER`,
  );
}
