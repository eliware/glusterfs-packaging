import { expect, test } from "@jest/globals";
import validateCandidateArchiveEntry from "../../../src/conductor/candidate-archive/policy.mjs";

test("accepts safe files and rejects unsafe paths, links, special files, and size limits", () => {
  expect(
    validateCandidateArchiveEntry({
      name: "nested/package.rpm",
      type: "file",
      data: Buffer.from("x"),
      maximumBytes: 2,
      scope: "bundle",
    }),
  ).toMatchObject({ normalizedPath: "nested/package.rpm", nextTotalBytes: 1 });
  expect(() =>
    validateCandidateArchiveEntry({ name: "../package.rpm", scope: "output", maximumBytes: 10 }),
  ).toThrow("unsafe path");
  expect(() =>
    validateCandidateArchiveEntry({ name: "../package.rpm", scope: "bundle", maximumBytes: 10 }),
  ).toThrow("unsafe path");
  expect(() =>
    validateCandidateArchiveEntry({
      name: "link",
      type: "link",
      scope: "output",
      maximumBytes: 10,
    }),
  ).toThrow("symbolic link");
  expect(() =>
    validateCandidateArchiveEntry({
      name: "fifo",
      type: "special",
      scope: "output",
      maximumBytes: 10,
    }),
  ).toThrow("special file");
  expect(() =>
    validateCandidateArchiveEntry({
      name: "link",
      type: "link",
      scope: "bundle",
      maximumBytes: 10,
    }),
  ).toThrow("symbolic link");
  expect(() =>
    validateCandidateArchiveEntry({
      name: "file",
      type: "file",
      scope: "bundle",
      maximumBytes: 10,
    }),
  ).toThrow("no file data");
  expect(() =>
    validateCandidateArchiveEntry({
      name: "file",
      type: "file",
      data: Buffer.from("xx"),
      totalBytes: 2,
      maximumBytes: 3,
      scope: "bundle",
    }),
  ).toThrow("size limit");
  expect(() =>
    validateCandidateArchiveEntry({
      name: "directory",
      type: "directory",
      maximumBytes: 10,
      scope: "bundle",
    }),
  ).toThrow("contains a link or special file");
  expect(() =>
    validateCandidateArchiveEntry({
      name: "file",
      type: "file",
      size: 4,
      maximumBytes: 3,
      scope: "output",
    }),
  ).toThrow("1 GiB size limit");
});

test("rejects invalid file sizes and invalid totals", () => {
  expect(() =>
    validateCandidateArchiveEntry({
      name: "file",
      type: "file",
      size: -1,
      maximumBytes: 10,
      scope: "output",
    }),
  ).toThrow("invalid size");
  expect(() =>
    validateCandidateArchiveEntry({
      name: "file",
      type: "file",
      totalBytes: -1,
      maximumBytes: 10,
      scope: "output",
    }),
  ).toThrow("invalid total size");
});
