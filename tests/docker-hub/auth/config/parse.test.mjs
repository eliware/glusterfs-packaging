import { expect, test } from "@jest/globals";
import parseDockerConfig from "../../../../src/docker-hub/auth/config/parse.mjs";

test("parses Docker configuration JSON", () => {
  expect(parseDockerConfig('{"auths":{}}')).toEqual({ auths: {} });
});

test("rejects malformed Docker configuration JSON", () => {
  expect(() => parseDockerConfig("not-json")).toThrow();
});
