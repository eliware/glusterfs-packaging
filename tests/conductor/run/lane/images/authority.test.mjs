import { test, expect, jest } from "@jest/globals";
import authority from "../../../../../src/conductor/run/lane/images/authority.mjs";
test("blocks siblings and future calls after one failed check", async () => {
  let release;
  const verifyAuthority = jest
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    )
    .mockRejectedValueOnce(new Error("lost"));
  const { protect } = authority({ verifyAuthority });
  const record = jest.fn();
  const late = protect(record)();
  await expect(protect(record)()).rejects.toThrow("lost");
  release();
  await expect(late).rejects.toThrow("lost");
  await expect(protect(record)()).rejects.toThrow("lost");
  expect(record).not.toHaveBeenCalled();
});
test("checks cancellation again after verification", async () => {
  const controller = new AbortController();
  const { verify } = authority({
    signal: controller.signal,
    verifyAuthority: () => controller.abort(new Error("aborted")),
  });
  await expect(verify()).rejects.toThrow("aborted");
});
