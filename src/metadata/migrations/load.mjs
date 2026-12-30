import { pathToFileURL } from "node:url";
import path from "node:path";
export default async function loadMigrationModule(migration, services) {
  const module = await services.loadMigration(
    pathToFileURL(path.join(services.migrationsDirectory, migration.name)).href,
  );
  if (typeof module.migrate !== "function")
    throw new Error(`migration ${migration.name} does not export migrate()`);
  return module;
}
