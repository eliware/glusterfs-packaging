import { test, expect } from "@jest/globals";
import * as module from "../../../src/docker-hub/quota/reference.mjs";

test("exposes the Docker Hub reference test API", () =>
  expect(Object.keys(module).length).toBeGreaterThan(0));
