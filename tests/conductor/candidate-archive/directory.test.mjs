import { expect, test } from "@jest/globals";
import readZipDirectory from "../../../src/conductor/candidate-archive/directory.mjs";

test("rejects archives without a ZIP directory record", () => {
  expect(() => readZipDirectory(Buffer.alloc(32))).toThrow("no ZIP directory");
});
