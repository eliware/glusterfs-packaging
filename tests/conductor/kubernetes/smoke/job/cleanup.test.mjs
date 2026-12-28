import { expect, jest, test } from "@jest/globals";
import cleanupSmokeJob from "../../../../../src/conductor/kubernetes/smoke/job/cleanup.mjs";

test("deletes completed Jobs and skips absent or aborted Jobs", async () => {
  const request = jest.fn(async () => {});
  await cleanupSmokeJob({ deleteJob: false, request, jobUrl: "/job" });
  await cleanupSmokeJob({ deleteJob: true, signal: { aborted: true }, request, jobUrl: "/job" });
  expect(request).not.toHaveBeenCalled();
  await cleanupSmokeJob({ deleteJob: true, request, jobUrl: "/job" });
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
    message: "could not delete the privileged smoke Job",
    cause: expect.objectContaining({ message: "denied" }),
  });
});
