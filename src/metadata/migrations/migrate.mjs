import { pathToFileURL } from "node:url";
import { readdir } from "node:fs/promises";
import path from "node:path";
import packageVersion from "../../package/version.mjs";
import compareVersions from "./compare-versions.mjs";
const migrationsDirectory = path.resolve(import.meta.dirname, "../../migrations");
async function availableMigrations(directory, readDirectory) {
  const names = await readDirectory(directory).catch(() => []);
  return names
    .map((name) => {
      const match = name.match(/^(\d+\.\d+\.\d+)(?:-[0-9A-Za-z.-]+)?\.mjs$/);
      return match ? { name, version: match[1] } : null;
    })
    .filter(Boolean)
    .sort((left, right) => compareVersions(left.version, right.version));
}
export default async function migrateMetadata(
  value,
  label = "metadata document",
  dependencies = {},
) {
  const services = Object.assign(
    {
      migrationsDirectory,
      readdir,
      loadMigration: (url) => import(url),
    },
    dependencies,
  );
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(`${label} metadata document must be an object`);
  if (Object.hasOwn(value, "meta_version")) throw new Error(`${label} uses legacy meta_version`);
  if (typeof value.metadata_version !== "string")
    throw new Error(`${label} metadata version is missing`);
  const currentVersion = packageVersion();
  if (compareVersions(value.metadata_version, currentVersion) > 0)
    throw new Error(
      `${label} metadata version ${value.metadata_version} is newer than package version ${currentVersion}`,
    );
  let document = { ...value };
  let changed = false;
  for (const migration of await availableMigrations(
    services.migrationsDirectory,
    services.readdir,
  )) {
    if (
      compareVersions(migration.version, value.metadata_version) <= 0 ||
      compareVersions(migration.version, currentVersion) > 0
    )
      continue;
    const module = await services.loadMigration(
      pathToFileURL(path.join(services.migrationsDirectory, migration.name)).href,
    );
    if (typeof module.migrate !== "function")
      throw new Error(`migration ${migration.name} does not export migrate()`);
    document = await module.migrate(document);
    if (!document || typeof document !== "object" || Array.isArray(document))
      throw new Error(`migration ${migration.name} returned an invalid document`);
    document = { ...document, metadata_version: migration.version };
    changed = true;
  }
  return { document, changed };
}
