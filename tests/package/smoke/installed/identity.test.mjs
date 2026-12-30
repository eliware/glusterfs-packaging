import { test, expect } from "@jest/globals";
import validate from "../../../../src/package/smoke/installed/identity.mjs";
import { entry, pkg, environment, files } from "../../../../test-fixtures/installed-package.mjs";

test("binds the package bytes to the conductor digest and request", () => {
  const input = { environment, files, format: "deb" };
  expect(validate(input)).toBeUndefined();
  expect(() =>
    validate({ ...input, files: [entry(pkg.name, Buffer.from("y")), ...files.slice(1)] }),
  ).toThrow("does not match");
  expect(() =>
    validate({
      ...input,
      environment: { ...environment, CONDUCTOR_SMOKE_CANDIDATE_DIGEST: "wrong" },
    }),
  ).toThrow("identity");
  expect(() =>
    validate({ ...input, files: [...files, entry("unexpected.deb", Buffer.from("x"))] }),
  ).toThrow("unlisted");
});
