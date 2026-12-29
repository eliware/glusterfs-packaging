import { expect, jest, test } from "@jest/globals";
import cleanupSmokeJob from "../../../../../src/conductor/kubernetes/smoke/job/cleanup.mjs";

test("deletes completed Jobs after an abort and skips absent Jobs", async () => {
  const request = jest.fn(async () => {});
  await cleanupSmokeJob({ deleteJob: false, request, jobUrl: "/job" });
  await cleanupSmokeJob({ deleteJob: true, signal: { aborted: true }, request, jobUrl: "/job" });
  expect(request).toHaveBeenCalledTimes(1);
  await cleanupSmokeJob({ deleteJob: true, request, jobUrl: "/job" });
  expect(request).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenCalledWith("/job", expect.objectContaining({ method: "DELETE" }));
});

test("wraps Job deletion failures", async () => {
  await expect(
    cleanupSmokeJob({
      deleteJob: true,
      request: jest.fn(async () => {
        throw new Error("denied");
      }),
      jobUrl: "/job",
    }),
  ).rejects.toMatchObject({
    message: "could not delete the smoke Job",
    cause: expect.objectContaining({ message: "denied" }),
  });
});
