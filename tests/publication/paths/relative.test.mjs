import { test, expect } from "@jest/globals";
import method from "../../../src/publication/paths/relative.mjs";

test("normalizes relative and absolute publication URLs", () => {
  expect(method("/debian/bookworm/Packages.gz")).toBe("debian/bookworm/Packages.gz");
  expect(method("https://glusterfs.eliware.org/debian/package%20name.deb?download=1")).toBe(
    "debian/package name.deb",
  );
});

test.each(["", "/", "%E0%A4%A", "../secret", "a/./b", "a\\b"])(
  "rejects unsafe publication paths: %s",
  (reference) => {
    expect(() => method(reference)).toThrow(/publication path/);
  },
);

test("rejects external publication URL origins", () => {
  expect(() => method("https://attacker.example/metadata/provenance.json")).toThrow(
    "invalid publication path",
  );
});
