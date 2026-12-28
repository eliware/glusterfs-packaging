import { expect, test } from "@jest/globals";
import addCandidateArchiveBytes from "../../../src/conductor/candidate-archive/size.mjs";

test("adds bytes within the archive limit", () => {
  expect(addCandidateArchiveBytes(4, 3, 7)).toBe(7);
});

test("rejects bytes beyond the archive limit", () => {
  expect(() => addCandidateArchiveBytes(4, 4, 7)).toThrow("archive exceeds the size limit");
});
