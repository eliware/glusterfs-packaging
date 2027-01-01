import { test, expect } from "@jest/globals";
import fn from "../../../src/publish/package-candidate/provenance.mjs";
test("keeps build logs and assets outside the repository", async () => {
  const args = await fn({
    root: "/repo",
    candidateRoot: "/candidate",
    packageRoot: "/rpm",
    packageFormat: "rpm",
  });
  expect(args[1]).toContain("/candidate/.provenance-record.json");
  expect(args[1]).not.toContain("--asset");
});
