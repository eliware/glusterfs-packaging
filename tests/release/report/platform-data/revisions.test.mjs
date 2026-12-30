import { expect, test } from "@jest/globals";
import collectRevisions from "../../../../src/release/report/platform-data/revisions.mjs";
test("keeps unique versions and short commits from accepted results", () => {
  const build = { version: "11", source_commit: "a".repeat(40) };
  expect(
    collectRevisions([
      { status: "published", build },
      { status: "fulfilled", build },
      { status: "partial", source_commit: "b".repeat(40) },
      { status: "rejected", source_commit: "bad" },
    ]),
  ).toEqual({ versions: ["release 11"], commits: ["a".repeat(12), "b".repeat(12)] });
});
