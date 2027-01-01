import { test, expect } from "@jest/globals";
import fn from "../src/catalog-repositories.mjs";
test("links only RPM repositories", () => {
  const lane = { packageFormat: "rpm", distribution: "epel10", candidate: "v1" };
  expect(fn(lane).rpm_repo).toBe("/el10/x86_64/stable/");
  expect(fn({ ...lane, channel: "preview" }).repositories.rpm).toBe("/el10/x86_64/previews/v1/");
  for (const invalid of [{ candidate: "" }, { distribution: "other" }, { packageFormat: "other" }])
    expect(() => fn({ ...lane, ...invalid })).toThrow();
});
