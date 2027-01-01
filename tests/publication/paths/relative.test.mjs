import { test, expect } from "@jest/globals";
import method from "../../../src/publication/paths/relative.mjs";

test("normalizes relative and absolute publication URLs", () => {
  expect(method("/metadata/runs/run/provenance.json")).toBe("metadata/runs/run/provenance.json");
  expect(method("https://glusterfs.eliware.org/el10/package%20name.rpm?download=1")).toBe(
    "el10/package name.rpm",
  );
});

test.each([undefined, "", "/metadata/../secret", "/", "%E0%A4%A", "../secret", "a/./b", "a\\b"])(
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
