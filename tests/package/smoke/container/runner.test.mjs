import { expect, jest, test } from "@jest/globals";
import recordContainerSmokeRun from "../../../../src/package/smoke/container/runner.mjs";

const setup = () => ({
  record: jest.fn(async (input) => ({ status: input.status, detail: input.detail })),
  log: jest.fn(),
  setExitCode: jest.fn(),
});

test("delegates a passing result with trimmed output details", async () => {
  const input = setup();
  const validation = await recordContainerSmokeRun({
    code: 0,
    stdout: "first\nlast\n",
    stderr: "",
    runId: "run-1",
    resultFile: "/validation.json",
    distribution: "debian-bookworm",
    label: "Debian 12",
    repositoryDetail: "repository checked",
    provenanceDetail: "provenance checked",
    record: input.record,
    log: input.log,
    setExitCode: input.setExitCode,
  });
  expect(input.record).toHaveBeenCalledWith(
    expect.objectContaining({ status: "passed", detail: "first; last", runId: "run-1" }),
  );
  expect(input.log).toHaveBeenCalledWith(JSON.stringify(validation, null, 2));
  expect(input.setExitCode).not.toHaveBeenCalled();
});

test("delegates failed output and sets the child exit code", async () => {
  const input = setup();
  await recordContainerSmokeRun({
    code: 2,
    stdout: "",
    stderr: "failed\nwith detail",
    runId: "run-2",
    resultFile: "/validation.json",
    distribution: "centos-stream-10",
    label: "CentOS Stream 10",
    repositoryDetail: "repository checked",
    provenanceDetail: "provenance checked",
    record: input.record,
    log: input.log,
    setExitCode: input.setExitCode,
    now: () => new Date("2026-12-27T08:30:00Z"),
  });
  expect(input.record).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failed", detail: "failed; with detail" }),
  );
  expect(input.setExitCode).toHaveBeenCalledWith(2);
});

test("uses a failed status when no output and no exit code are available", async () => {
  const input = setup();
  await recordContainerSmokeRun({
    code: null,
    stdout: "",
    stderr: "",
    runId: "run-3",
    resultFile: "/validation.json",
    distribution: "debian-bookworm",
    label: "Debian 12",
    repositoryDetail: "repository checked",
    provenanceDetail: "provenance checked",
    record: input.record,
    log: input.log,
    setExitCode: input.setExitCode,
    now: () => new Date("2026-12-27T08:30:00Z"),
  });
  expect(input.record).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failed", detail: "no detail" }),
  );
  expect(input.setExitCode).toHaveBeenCalledWith(1);
});
