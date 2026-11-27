import { test } from "@jest/globals";
import { assertScriptParses } from "../../test-fixtures/script-test.mjs";

test("docker-hub-auth.mjs parses without starting an authentication process", async () => {
  await assertScriptParses("src/docker-hub/auth.mjs");
});
