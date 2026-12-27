import { expect, jest, test } from "@jest/globals";
import preflightDebTools from "../../../src/package-build/debs/preflight.mjs";

test("checks each required Debian build tool", async () => {
  const execute = jest.fn(async () => {});
  await preflightDebTools({ execute });
  expect(execute.mock.calls).toEqual([
    ["which", ["git"]],
    ["which", ["dpkg-buildpackage"]],
    ["which", ["mk-build-deps"]],
    ["which", ["sha256sum"]],
  ]);
});

test("stops when a required tool is missing", async () => {
  const execute = jest.fn(async (_command, [tool]) => {
    if (tool === "mk-build-deps") throw new Error("missing tool");
  });
  await expect(preflightDebTools({ execute })).rejects.toThrow("missing tool");
  expect(execute).toHaveBeenCalledTimes(3);
});
