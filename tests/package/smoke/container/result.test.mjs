import { expect, test } from "@jest/globals";
import createContainerSmokeResult from "../../../../src/package/smoke/container/result.mjs";

test("derives successful and failed smoke results", () => {
  expect(createContainerSmokeResult({ code: 0, stdout: "ok", stderr: "" })).toEqual({
    exitCode: 0,
    status: "passed",
    detail: "ok",
  });
  expect(
    createContainerSmokeResult({ code: 2, stdout: "one\ntwo\nthree\nfour", stderr: "" }),
  ).toEqual({
    exitCode: 2,
    status: "failed",
    detail: "two; three; four",
  });
  expect(createContainerSmokeResult({ code: null, stdout: "", stderr: "" })).toEqual({
    exitCode: 1,
    status: "failed",
    detail: "no detail",
  });
});
