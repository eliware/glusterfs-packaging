import { expect, jest, test } from "@jest/globals";
import path from "node:path";
const execute = jest.fn();
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({ runInteractive: execute }))()["runInteractive"],
}));
const { default: syncRamCache } = await import("../../src/package-build/sync-ram-cache.mjs");

test("syncs the RAM cache back to the mounted disk directory", async () => {
  await syncRamCache({});
  expect(execute).toHaveBeenCalledWith("rsync", [
    "-a",
    "--delete",
    `${path.join("/workspace", "ccache")}/`,
    "/cache-disk/",
  ]);
});
