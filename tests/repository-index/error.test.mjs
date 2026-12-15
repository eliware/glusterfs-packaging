import { expect, test } from "@jest/globals";
import pathError from "../../src/repository-index/error.mjs";

test("preserves the cause and path in repository errors", () => {
  const cause = new Error("denied");
  const error = pathError("read repository directory", "/repo", cause);
  expect(error.message).toBe("Could not read repository directory /repo: denied");
  expect(error.cause).toBe(cause);
});
