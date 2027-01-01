import { expect, test } from "@jest/globals";
import signingArguments from "../../../src/sign/repository/arguments.mjs";
import { repoRoot } from "../../../src/lib/values.mjs";

test("uses the stable directory for each omitted argument", () => {
  const stable = "/repo/artifacts/el10/x86_64/stable";
  expect(signingArguments([], "/repo")).toEqual([stable, stable]);
  expect(signingArguments(["node", "sign", "/v"], "/repo")).toEqual(["/v", stable]);
  expect(signingArguments(["node", "sign", "/v", "/s"])).toEqual(["/v", "/s"]);
  expect(signingArguments()).toEqual([
    process.argv[2] || repoRoot + "/artifacts/el10/x86_64/stable",
    process.argv[3] || repoRoot + "/artifacts/el10/x86_64/stable",
  ]);
});
