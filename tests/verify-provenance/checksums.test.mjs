import { expect, test } from "@jest/globals";
import parseProvenanceChecksums from "../../src/verify-provenance/checksums.mjs";

test("parses checksum records and rejects malformed or duplicate paths", () => {
  const digest = "a".repeat(64);
  expect(parseProvenanceChecksums(`${digest}  package.rpm\n`)).toEqual(
    new Map([["package.rpm", digest]]),
  );
  expect(() => parseProvenanceChecksums("bad line\n")).toThrow("invalid checksum line");
  expect(() =>
    parseProvenanceChecksums(`${digest}  package.rpm\n${digest}  package.rpm\n`),
  ).toThrow("duplicate checksum path");
});
