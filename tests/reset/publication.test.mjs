import { expect, jest, test } from "@jest/globals";
import restorePublication from "../../src/reset/publication.mjs";
import { METADATA_VERSION } from "../../src/metadata/version/value.mjs";

test("restores versioned seed records and rebuilds the index", async () => {
  const deps = {
    publicationRoot: "/publish",
    repoRoot: "/repo",
    execPath: "node",
    list: async () => [],
    remove: jest.fn(),
    makeDirectory: jest.fn(),
    read: async () => "{}",
    write: jest.fn(),
    execute: jest.fn(),
    copy: jest.fn(),
  };
  await restorePublication(deps);
  expect(deps.write).toHaveBeenCalledTimes(4);
  expect(JSON.parse(deps.write.mock.calls[0][1]).metadata_version).toBe(METADATA_VERSION);
  expect(deps.execute).toHaveBeenCalledWith("node", [
    "/repo/bin/generate-repository-index.mjs",
    "--root",
    "/publish",
  ]);
  expect(deps.copy).toHaveBeenCalledTimes(2);
});
