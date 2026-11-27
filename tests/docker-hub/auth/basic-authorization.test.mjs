import { test, expect } from "@jest/globals";
import method from "../../../src/docker-hub/auth/basic-authorization.mjs";

test("exposes the Docker Hub basic authorization method", () =>
  expect(typeof method).toBe("function"));
