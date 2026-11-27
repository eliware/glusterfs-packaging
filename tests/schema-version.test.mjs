import { test } from "@jest/globals";
import { assertScriptParses } from "../test-fixtures/script-test.mjs";

test("schema-version.mjs parses without executing runtime side effects", async () => {
  await assertScriptParses("src/schema-version.mjs");
});
