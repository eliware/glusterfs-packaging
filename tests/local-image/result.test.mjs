import { test } from "@jest/globals";
import { assertScriptParses } from "../../test-fixtures/script-test.mjs";

test("local-image-result.mjs parses without executing runtime side effects", async () => {
  await assertScriptParses("src/local-image/result.mjs");
});
