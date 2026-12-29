import { test, expect } from "@jest/globals";
import check from "../../../src/publish/package-candidate/layout.mjs";
import fixture from "../../../test-fixtures/publication.mjs";

for (const distribution of ["debian", "epel10"]) {
  test("restricts the public files for " + distribution, () => {
    const input = fixture(distribution);
    const result = check(input);
    expect(result.publicFiles.has(input.pkg)).toBe(true);
    expect(result.publicFiles.has("build.log")).toBe(false);
    for (const name of [
      "rpm/extra",
      "deb/extra",
      "private.rpm",
      "pool/other.deb",
      "repodata/unlisted",
    ]) {
      const bad = fixture(distribution);
      bad.add(name);
      expect(() => check(bad)).toThrow(/Unexpected|exact package set/);
    }
    for (const name of [input.pkg, ".packages-signed", "build-proof.json"]) {
      const bad = fixture(distribution);
      bad.add(name, "changed");
      expect(() => check(bad)).toThrow();
    }
    input.outputs.push({ path: "../bad" });
    expect(() => check(input)).toThrow();
  });
}
