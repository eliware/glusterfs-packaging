import { expect, jest, test } from "@jest/globals";
import assign from "../../../src/conductor/resolve-run/builders.mjs";
test("requires a single pinned RPM builder", () => {
  const pin = "example.invalid/builder@sha256:" + "a".repeat(64);
  const env = jest.fn(() => pin);
  expect(assign([{}, {}], env)).toEqual([{ builderImage: pin }, { builderImage: pin }]);
  expect(env).toHaveBeenCalledTimes(1);
  expect(env).toHaveBeenCalledWith("RPM_BUILDER_IMAGE", "");
  expect(() => assign([{}], () => "builder:latest")).toThrow("pinned digest");
});
