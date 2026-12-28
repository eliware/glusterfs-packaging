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
    validation: { request_id: "1234", attempt: 2, stage: "smoke-3" },
    record: input.record,
    log: input.log,
    setExitCode: input.setExitCode,
  });
  expect(input.record).toHaveBeenCalledWith(
    expect.objectContaining({
      runId: "run-1",
      smokeValidation: { request_id: "1234", attempt: 2, stage: "smoke-3" },
    }),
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
  expect(input.record).toHaveBeenCalledWith(expect.objectContaining({ runId: "run-2" }));
  expect(input.setExitCode).toHaveBeenCalledWith(2);
});
