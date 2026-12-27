import { expect, jest, test } from "@jest/globals";
import createSmokeRequestWithTimeout from "../../../../src/conductor/kubernetes/smoke/request-timeout.mjs";

test("combines the Lease signal with the API request timeout", async () => {
  const controller = new AbortController();
  const request = jest.fn(async (_url, options) => options.signal);
  const boundedRequest = createSmokeRequestWithTimeout(request, 10_000);
  const signal = await boundedRequest("/jobs", { signal: controller.signal });
  controller.abort(new Error("lease lost"));
  expect(signal.aborted).toBe(true);
  expect(request).toHaveBeenCalledWith("/jobs", { signal });
});

test("applies an API timeout when the caller has no signal", async () => {
  const request = jest.fn(
    (_url, options) =>
      new Promise((resolve) =>
        options.signal.addEventListener("abort", () => resolve(options.signal.aborted), {
          once: true,
        }),
      ),
  );
  const boundedRequest = createSmokeRequestWithTimeout(request, 1);
  await expect(boundedRequest("/jobs")).resolves.toBe(true);
  expect(request.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
});
