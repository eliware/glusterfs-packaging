import { expect, test } from "@jest/globals";
import load from "../../../src/metadata/migrations/load.mjs";
test("loads a migration from an encoded file URL", async () => {
  const services = {
    migrationsDirectory: "/test folder",
    loadMigration: async (url) => ({ url, migrate: (value) => value }),
  };
  const module = await load({ name: "1.0.0.mjs" }, services);
  expect(module.url).toBe("file:///test%20folder/1.0.0.mjs");
  expect(module.migrate(1)).toBe(1);
});
