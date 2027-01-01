import { expect, test } from "@jest/globals";
import createPackageRecord from "../../../../src/conductor/write/package/provenance-record.mjs";

test("rejects workflow-only results", async () => {
  await expect(createPackageRecord({ result: { run_id: 42 } })).rejects.toThrow(
    "conductor build proof",
  );
});

test("writes direct conductor proof without Actions workflow fields", async () => {
  const build = { schema: 1, provider: "conductor", request_id: "1234567890124" };
  const record = await createPackageRecord({
    lane: {
      id: "epel10-stable",
      channel: "stable",
      version: "11.2",
      packageVersion: "11.2-1",
      sourceRef: "main",
      sourceCommit: "source-commit",
    },
    result: { run_id: "conductor-run", build },
    runId: "conductor-run",
    repoRoot: "/repo",
    run: async () => ({ stdout: "package-commit\n" }),
    packageRepository: "/stable/",
    validation: { status: "passed" },
  });
  expect(record.build).toBe(build);
  expect(record).not.toHaveProperty("workflow");
  expect(record).not.toHaveProperty("workflow_run_id");
  expect(record).not.toHaveProperty("workflow_url");
});
