import { expect, jest, test } from "@jest/globals";
import recordContainerSmokeRun from "../../../../src/package/smoke/container/runner.mjs";

const setup = () => ({
  write: jest.fn(async () => {}),
  log: jest.fn(),
  setExitCode: jest.fn(),
});

test("records a passing container run with trimmed output details", async () => {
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
    write: input.write,
    log: input.log,
    setExitCode: input.setExitCode,
  });
  expect(validation.distributions[0].container_core).toEqual({
    status: "passed",
    detail: "first; last",
  });
  expect(input.write).toHaveBeenCalledWith("/validation.json", expect.stringContaining("run-1"));
  expect(input.log).toHaveBeenCalledWith(JSON.stringify(validation, null, 2));
  expect(validation.generated).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  expect(input.setExitCode).not.toHaveBeenCalled();
});

test("records failed output and sets the child exit code", async () => {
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
    write: input.write,
    log: input.log,
    setExitCode: input.setExitCode,
    now: () => new Date("2026-12-27T08:30:00Z"),
  });
  const saved = JSON.parse(input.write.mock.calls[0][1]);
  expect(saved.distributions[0].container_core).toEqual({
    status: "failed",
    detail: "failed; with detail",
  });
  expect(input.setExitCode).toHaveBeenCalledWith(2);
});

test("uses no detail when the container produced no output", async () => {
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
    write: input.write,
    log: input.log,
    setExitCode: input.setExitCode,
    now: () => new Date("2026-12-27T08:30:00Z"),
  });
  expect(JSON.parse(input.write.mock.calls[0][1]).distributions[0].container_core).toEqual({
    status: "failed",
    detail: "no detail",
  });
  expect(input.setExitCode).toHaveBeenCalledWith(1);
});
