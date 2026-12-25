import { createHash } from "node:crypto";
import { test, expect, jest } from "@jest/globals";
import acceptWorkflowCandidate from "../../../src/conductor/package/accept-workflow-candidate.mjs";
import zip from "../../../test-fixtures/package-workflow-archive.mjs";

const sha = (data) => createHash("sha256").update(data).digest("hex");

test("checks the artifact digest and extracts the bound candidate", async () => {
  const result = Buffer.from(JSON.stringify({ source_commit: "a".repeat(40) }));
  const payload = Buffer.from("package");
  const expected = {
    request_id: "request-1",
    lane: "lane-1",
    source_commit: "a".repeat(40),
    workflow_revision: "b".repeat(40),
    conductor_revision: "c".repeat(40),
    builder_image: `ghcr.io/eliware/glusterfs-el10-package-builder@sha256:${"d".repeat(64)}`,
    run_id: "7",
    attempt: 2,
  };
  const files = [
    { name: "result.json", sha256: sha(result) },
    { name: "rpm/package.rpm", sha256: sha(payload) },
  ];
  const bytes = zip([
    ["bundle.json", JSON.stringify({ ...expected, files })],
    ["result.json", result],
    ["rpm/package.rpm", payload],
  ]);
  const mkdir = jest.fn(async () => {});
  const writeFile = jest.fn(async () => {});
  const digest = `sha256:${sha(bytes)}`;
  const actual = await acceptWorkflowCandidate({
    downloaded: { bytes, artifact: { digest } },
    run: { id: 7, run_attempt: 2 },
    requestId: expected.request_id,
    workflowRevision: expected.workflow_revision,
    conductorRevision: expected.conductor_revision,
    builderImage: expected.builder_image,
    lane: { id: expected.lane, sourceCommit: expected.source_commit },
    candidateDir: "/candidate",
    mkdir,
    readFile: async () => {
      throw Object.assign(new Error("missing"), { code: "ENOENT" });
    },
    writeFile,
    readdir: async () => {
      throw Object.assign(new Error("missing"), { code: "ENOENT" });
    },
  });
  expect(actual).toBe(digest);
  expect(writeFile).toHaveBeenCalledTimes(3);
});
