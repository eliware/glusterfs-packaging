import { createHash } from "node:crypto";
import { test, expect } from "@jest/globals";
import verifyCandidateBundle from "../../src/conductor/verify-candidate-bundle.mjs";

function entry(name, data, type = "file") {
  const content = Buffer.from(data);
  return {
    name,
    type,
    data: content,
    sha256: createHash("sha256").update(content).digest("hex"),
  };
}

function bundle(overrides = {}) {
  const artifact = entry("candidate/rpm/package.rpm", "rpm-data");
  const manifest = entry(
    "bundle.json",
    JSON.stringify({
      request_id: "request-1",
      lane: "epel10-stable",
      source_commit: "source-sha",
      workflow_revision: "workflow-sha",
      run_id: "run-1",
      attempt: 1,
      files: [{ name: artifact.name, sha256: artifact.sha256 }],
      ...overrides,
    }),
  );
  return [manifest, artifact];
}

const expected = {
  request_id: "request-1",
  lane: "epel10-stable",
  source_commit: "source-sha",
  workflow_revision: "workflow-sha",
  run_id: "run-1",
  attempt: 1,
};

test("accepts a candidate bundle bound to the requested run", () => {
  expect(verifyCandidateBundle({ entries: bundle(), expected })).toMatchObject({
    manifest: expected,
    totalBytes: expect.any(Number),
  });
});

test("rejects missing, mismatched, unsafe, duplicate, linked and oversized content", () => {
  expect(() => verifyCandidateBundle({ entries: [], expected })).toThrow("has no entries");
  expect(() =>
    verifyCandidateBundle({ entries: bundle({ request_id: "stale" }), expected }),
  ).toThrow("request_id does not match");
  expect(() =>
    verifyCandidateBundle({ entries: [entry("../escape", "x"), ...bundle()], expected }),
  ).toThrow("unsafe path");
  expect(() => verifyCandidateBundle({ entries: [...bundle(), bundle()[1]], expected })).toThrow(
    "duplicate paths",
  );
  expect(() =>
    verifyCandidateBundle({ entries: [entry("link", "x", "symlink"), ...bundle()], expected }),
  ).toThrow("link or special file");
  expect(() => verifyCandidateBundle({ entries: bundle(), expected, maximumBytes: 2 })).toThrow(
    "size limit",
  );
});

test("rejects corrupt hashes and invalid manifests", () => {
  const corrupt = bundle();
  corrupt[1].data = Buffer.from("different");
  expect(() => verifyCandidateBundle({ entries: corrupt, expected })).toThrow("hash mismatch");
  expect(() => verifyCandidateBundle({ entries: [entry("bundle.json", "{")], expected })).toThrow(
    "invalid JSON",
  );
});

test("rejects invalid entry data and unsafe manifest references", () => {
  const missingData = { name: "candidate/file", type: "file", data: "text", sha256: "x" };
  expect(() => verifyCandidateBundle({ entries: [missingData], expected })).toThrow("no file data");
  expect(() =>
    verifyCandidateBundle({ entries: [entry("candidate/file", "content")], expected }),
  ).toThrow("no manifest");
  expect(() =>
    verifyCandidateBundle({ entries: [entry("folder\\file", "content")], expected }),
  ).toThrow("unsafe path");
  expect(() =>
    verifyCandidateBundle({ entries: [entry("bundle.json", "{}")], expected: undefined }),
  ).toThrow();
  const dataEntry = entry("candidate/file", "content");
  const noBuffer = { ...dataEntry, data: "content" };
  expect(() =>
    verifyCandidateBundle({ entries: [entry("bundle.json", "{}"), noBuffer], expected }),
  ).toThrow("no file data");
  const invalidPath = entry("bundle.json", JSON.stringify({ files: [{ name: "../escape" }] }));
  expect(() => verifyCandidateBundle({ entries: [invalidPath], expected: {} })).toThrow(
    "missing or unsafe file",
  );
  const missingFile = entry("bundle.json", JSON.stringify({ files: [{ name: "missing" }] }));
  expect(() => verifyCandidateBundle({ entries: [missingFile], expected: {} })).toThrow(
    "missing or unsafe file",
  );
  const wrongHash = entry(
    "bundle.json",
    JSON.stringify({ files: [{ name: dataEntry.name, sha256: "bad" }] }),
  );
  expect(() => verifyCandidateBundle({ entries: [wrongHash, dataEntry], expected: {} })).toThrow(
    "hash mismatch",
  );
});

test("rejects a manifest without a referenced file list", () => {
  expect(() =>
    verifyCandidateBundle({ entries: [entry("bundle.json", JSON.stringify({}))], expected: {} }),
  ).toThrow("manifest has no file list");
});

test("rejects files that the manifest does not bind", () => {
  const entries = bundle();
  entries.push(entry("unlisted.txt", "extra"));
  expect(() => verifyCandidateBundle({ entries, expected })).toThrow(
    "contains files missing from its manifest",
  );
  const artifact = entries[1];
  const duplicateManifest = entry(
    "bundle.json",
    JSON.stringify({
      ...expected,
      files: [
        { name: artifact.name, sha256: artifact.sha256 },
        { name: artifact.name, sha256: artifact.sha256 },
      ],
    }),
  );
  expect(() => verifyCandidateBundle({ entries: [duplicateManifest, artifact], expected })).toThrow(
    "manifest contains duplicate paths",
  );
});
