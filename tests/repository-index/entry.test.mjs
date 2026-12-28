import { expect, test } from "@jest/globals";
import createRepositoryEntries from "../../src/repository-index/entry.mjs";

test("filters ignored names, formats URLs, and sorts directories before files", async () => {
  const entries = await createRepositoryEntries(
    "/repo/",
    [{ name: ".hidden" }, { name: "z file" }, { name: "child" }, { name: "repository-index.json" }],
    async ({ name }) => ({
      name,
      type: name === "child" ? "directory" : "file",
      size: 1,
      modified: "date",
    }),
  );
  expect(entries.map(({ name }) => name)).toEqual(["child", "z file"]);
  expect(entries[0].href).toBe("/repo/child/");
  expect(entries[1].href).toBe("/repo/z%20file");
});
