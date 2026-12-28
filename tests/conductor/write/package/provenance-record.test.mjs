import { expect, test } from "@jest/globals";
import createPackageRecord from "../../../../src/conductor/write/package/provenance-record.mjs";

test("assembles package provenance from lane and workflow data", async () => {
  const record = await createPackageRecord({
    lane: {
      id: "debian",
      channel: "stable",
      version: "11.2",
      packageVersion: "11.2-1",
      sourceRef: "main",
      sourceCommit: "source-commit",
      workflow: "build.yml",
    },
    result: { run_id: 42 },
    runId: "run-1",
    repoRoot: "/repo",
    run: async () => ({ stdout: "package-commit\n" }),
    packageRepository: "/stable/",
    validation: { status: "passed" },
    smoke2: { status: "passed" },
  });
  expect(record).toMatchObject({
    kind: "package",
    run_id: "run-1",
    lane: "debian",
    packaging_commit: "package-commit",
    workflow_run_id: 42,
    workflow_url: "https://github.com/eliware/glusterfs-packaging/actions/runs/42",
    validation: { status: "passed" },
    smoke2: { status: "passed" },
  });
});
