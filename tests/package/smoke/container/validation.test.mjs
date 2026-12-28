import { expect, jest, test } from "@jest/globals";
import writeContainerSmokeValidation from "../../../../src/package/smoke/container/validation.mjs";

test("writes validation with a normalized timestamp", async () => {
  const record = jest.fn(async (value) => value);
  const result = await writeContainerSmokeValidation({
    runId: "run-1",
    resultFile: "/validation.json",
    distribution: "debian-bookworm",
    label: "Debian 12",
    status: "passed",
    detail: "ready",
    repositoryDetail: "checked",
    provenanceDetail: "verified",
    record,
    now: () => new Date("2026-12-27T08:30:00.123Z"),
  });
  expect(result).toMatchObject({ status: "passed", generated: "2026-12-27T08:30:00Z" });
  expect(record).toHaveBeenCalledTimes(1);
});
