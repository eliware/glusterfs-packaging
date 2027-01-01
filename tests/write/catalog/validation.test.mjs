import { test, expect, jest } from "@jest/globals";
import fn from "../../../src/write/catalog/validation.mjs";
test("validates only supplied RPM proof", async () => {
  const args = new Map();
  expect(await fn({ args })).toEqual({ validation: null });
  args.set("validation-file", "file");
  const validate = jest.fn();
  await fn({ args, validate, read: async () => "{}" });
  expect(validate).toHaveBeenCalledWith({}, { coreField: "package_core", label: "package" });
});
