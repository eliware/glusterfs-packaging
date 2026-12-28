import { expect, jest, test } from "@jest/globals";
import readGhcrImages from "../../../src/audit-ghcr-catalog/inputs/ghcr.mjs";

test("queries tagged GHCR versions and parses the response", async () => {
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
  expect(runImpl).toHaveBeenCalledWith(
    "gh",
    expect.arrayContaining(["orgs/eliware/packages/container/gluster/versions?per_page=100"]),
    { capture: true },
  );
});
