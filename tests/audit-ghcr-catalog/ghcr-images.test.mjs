import { expect, jest, test } from "@jest/globals";
import readGhcrImages from "../../src/audit-ghcr-catalog/ghcr-images.mjs";

test("parses tagged GHCR versions", async () => {
  const runImpl = jest.fn(async () => ({ stdout: "latest\tsha256:abc\tnow\n" }));
  expect(await readGhcrImages({ packages: ["gluster"], owner: "eliware", runImpl })).toEqual([
    {
      package: "gluster",
      tag: "latest",
      digest: "sha256:abc",
      createdAt: "now",
      reference: "ghcr.io/eliware/gluster:latest",
    },
  ]);
});
