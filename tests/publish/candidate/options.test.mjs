import { test, expect } from "@jest/globals";
import fn from "../../../src/publish/candidate/options.mjs";
test("requires an RPM directory and supported mode", () => {
  const env = (_, fallback) => fallback;
  for (const args of [[], ["stable", "id", "-"], ["other", "id", "dir"]])
    expect(() => fn(["", "", ...args], env)).toThrow();
  for (const mode of ["", "preview"])
    expect(fn(["", "", mode, "id", "dir"], env)).toMatchObject({
      rpmDir: "dir",
      mode: mode || "stable",
      packageOnly: true,
      packageFormat: "rpm",
      distribution: "epel10",
    });
});
