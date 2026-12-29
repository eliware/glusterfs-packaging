import { test, expect } from "@jest/globals";
import check from "../../../src/publish/package-candidate/identity.mjs";
import fixture from "../../../test-fixtures/publication.mjs";

for (const distribution of ["debian", "ubuntu", "epel10"])
  for (const mode of ["stable", "preview"]) {
    test("checks signed build and saved smoke identity for " + distribution + " " + mode, () => {
      const input = fixture(distribution, mode);
      expect(check(input).lane).toEqual(input.lane);
      expect(check({ ...input, pending: undefined }).lane).toEqual(input.lane);
      expect(() => check({ ...input, candidate: "other" })).toThrow();
      for (const change of [
        { candidate_run_id: "999" },
        { validation: {} },
        { smoke2: [] },
        { build: {} },
      ])
        expect(() => check({ ...input, pending: { ...input.pending, ...change } })).toThrow();
      for (const file of [
        "result.json",
        "build-proof.json",
        "bundle.json",
        ".provenance-record.json",
        "smoke-2.json",
        "validation.json",
      ]) {
        const bad = fixture(distribution, mode);
        const data = bad.json(file);
        if (Array.isArray(data)) data[0].attempt++;
        else if (file === "result.json") data.source_commit = "bad";
        else data.source_commit = "b".repeat(40);
        bad.add(file, data);
        expect(() => check(bad)).toThrow();
      }
    });
  }
