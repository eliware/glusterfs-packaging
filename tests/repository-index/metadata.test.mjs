import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import readDirectoryMetadata from "../../src/repository-index/metadata.mjs";

test("reads optional metadata and logs errors other than missing files", async () => {
  const read = jest.fn(async (file) => {
    if (file.endsWith("metadata.json")) return { value: 1 };
    if (file.endsWith("provenance.json")) throw new Error("invalid");
    throw Object.assign(new Error("missing"), { code: "ENOENT" });
  });
  const log = jest.fn();
  await expect(readDirectoryMetadata("/repo", read, log)).resolves.toEqual({
    metadata: { value: 1 },
  });
  expect(log).toHaveBeenCalledWith(
    `Could not read optional repository metadata ${path.join("/repo", "provenance.json")}: invalid`,
  );
});
