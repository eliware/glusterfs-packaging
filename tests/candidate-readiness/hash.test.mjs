import { expect, test } from "@jest/globals";
import hashEntry from "../../src/candidate-readiness/hash.mjs";
test("records the relative path, byte count and SHA256", () => {
  expect(hashEntry("sub/a", Buffer.from("abc"))).toEqual({
    path: "sub/a",
    bytes: 3,
    sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  });
});
