import { expect, test } from "@jest/globals";
import withLogCount from "../../../src/conductor/status/log-count.mjs";
test("counts nonempty lines with either newline convention", async () => {
  expect(await withLogCount({ log_file: "fixture" }, async () => "one\r\n\r\ntwo\n")).toMatchObject(
    { log: "2" },
  );
});
test("preserves the saved count if the log disappears", async () => {
  expect(
    await withLogCount({ log_file: "fixture", log: "8" }, async () => {
      throw new Error("missing");
    }),
  ).toMatchObject({ log: "8" });
});
