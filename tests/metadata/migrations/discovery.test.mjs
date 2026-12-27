import { expect, jest, test } from "@jest/globals";
import discoverMigrations from "../../../src/metadata/migrations/discovery.mjs";

test("filters migration filenames and sorts semantic versions", async () => {
  const readDirectory = jest.fn(async () => [
    "notes.txt",
    "2.0.0.mjs",
    "1.10.0-release.mjs",
    "1.2.0.mjs",
    "bad.mjs",
  ]);
  await expect(discoverMigrations({ directory: "/migrations", readDirectory })).resolves.toEqual([
    { name: "1.2.0.mjs", version: "1.2.0" },
    { name: "1.10.0-release.mjs", version: "1.10.0" },
    { name: "2.0.0.mjs", version: "2.0.0" },
  ]);
  expect(readDirectory).toHaveBeenCalledWith("/migrations");
});

test("returns no migrations when the folder cannot be read", async () => {
  await expect(
    discoverMigrations({
      directory: "/missing",
      readDirectory: async () => {
        throw new Error();
      },
    }),
  ).resolves.toEqual([]);
});
