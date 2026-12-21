import { expect, jest, test } from "@jest/globals";
const atomicWrite = jest.fn();
jest.unstable_mockModule("../../../src/lib/atomic-write.mjs", () => ({ default: atomicWrite }));
const { default: persistMigration } =
  await import("../../../src/metadata/io/persist-migration.mjs");

test("persists the serialized migrated document", async () => {
  await persistMigration("/record", { version: 1 });
  expect(atomicWrite).toHaveBeenCalledWith("/record", '{\n  "version": 1\n}\n');
});
