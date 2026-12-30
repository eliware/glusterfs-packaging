import { expect, test } from "@jest/globals";
import readWorkerTls from "../../../src/conductor/workers/tls.mjs";
test("rejects an unsafe path before reading credentials", async () => {
  await expect(
    readWorkerTls({ caFile: "relative" }, 0, "example", async () => {
      throw new Error("unexpected read");
    }),
  ).rejects.toThrow("absolute file path");
});
