import { expect, jest, test } from "@jest/globals";
import loadCatalogValidations from "../../../src/write/catalog/validation.mjs";

test("uses the built-in validator by default", async () => {
  await expect(
    loadCatalogValidations({
      args: new Map([["validation-file", "package.json"]]),
      read: async () => "{}",
    }),
  ).rejects.toThrow("package validation checks must be an object");
});

test("reads both files before checking the package and container records", async () => {
  const events = [];
  const args = new Map([
    ["validation-file", "package.json"],
    ["container-validation-file", "container.json"],
  ]);
  const read = jest.fn(async (file, encoding) => {
    events.push(["read", file, encoding]);
    return JSON.stringify({ file });
  });
  const validate = jest.fn((value, options) => events.push(["validate", value, options]));
  await expect(loadCatalogValidations({ args, read, validate })).resolves.toEqual({
    validation: { file: "package.json" },
    containerValidation: { file: "container.json" },
  });
  expect(events).toEqual([
    ["read", "package.json", "utf8"],
    ["read", "container.json", "utf8"],
    ["validate", { file: "package.json" }, { coreField: "package_core", label: "package" }],
    ["validate", { file: "container.json" }, { coreField: "container_core", label: "container" }],
  ]);
});

test("skips absent files", async () => {
  const read = jest.fn();
  const validate = jest.fn();
  await expect(loadCatalogValidations({ args: new Map(), read, validate })).resolves.toEqual({
    validation: null,
    containerValidation: null,
  });
  expect(read).not.toHaveBeenCalled();
  expect(validate).not.toHaveBeenCalled();
});

test("propagates a container parse error before checking the package", async () => {
  const args = new Map([
    ["validation-file", "package.json"],
    ["container-validation-file", "container.json"],
  ]);
  const read = jest.fn(async (file) => (file === "package.json" ? "{}" : "{"));
  const validate = jest.fn();
  await expect(loadCatalogValidations({ args, read, validate })).rejects.toThrow(SyntaxError);
  expect(validate).not.toHaveBeenCalled();
});

test("propagates a package check failure before checking the container", async () => {
  const args = new Map([
    ["validation-file", "package.json"],
    ["container-validation-file", "container.json"],
  ]);
  const read = jest.fn(async () => "{}");
  const validate = jest.fn(() => {
    throw new Error("package failed");
  });
  await expect(loadCatalogValidations({ args, read, validate })).rejects.toThrow("package failed");
  expect(read).toHaveBeenCalledTimes(2);
  expect(validate).toHaveBeenCalledTimes(1);
});
