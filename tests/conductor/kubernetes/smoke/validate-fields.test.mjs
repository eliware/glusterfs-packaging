import { expect, test } from "@jest/globals";
import validateFields from "../../../../src/conductor/kubernetes/smoke/validate-fields.mjs";

test.each([
  ["run-1", "2", "lane", "deb", "smoke-1"],
  [1, "2", "lane", "deb", "smoke-1"],
  ["1", 2, "lane", "deb", "smoke-1"],
  ["1", "2", "..", "deb", "smoke-1"],
  ["1", "2", "lane", ".", "smoke-1"],
  ["1", "2", "lane", "deb", "x".repeat(64)],
])("rejects invalid smoke fields %j %j %j %j %j", (...fields) => {
  expect(() => validateFields(...fields)).toThrow();
});

test("preserves decimal strings and valid Kubernetes labels", () => {
  expect(() => validateFields("123", "456", "epel10-stable", "alma", "smoke-3")).not.toThrow();
});
