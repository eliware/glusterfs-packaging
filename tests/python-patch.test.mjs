import { expect, test } from "@jest/globals";
import pythonPatchAction from "../src/python-patch.mjs";

test.each([
  [null, "skip-missing"],
  ["sys.version[[:4]]", "skip-applied"],
  ["sys.version[[:3]]", "apply"],
  ["unrecognized source", "error"],
])("returns %s action for matching source", (source, action) => {
  expect(pythonPatchAction(source)).toBe(action);
});
