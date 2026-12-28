import { expect, test } from "@jest/globals";
import decodeAuth from "../../../../src/docker-hub/auth/config/auth-value.mjs";

test("decodes credentials with colons in the password", () => {
  expect(decodeAuth(Buffer.from("user:pass:word").toString("base64"))).toEqual({
    username: "user",
    password: "pass:word",
  });
  expect(decodeAuth("")).toBeNull();
  expect(decodeAuth("OnBhc3M=")).toBeNull();
});
