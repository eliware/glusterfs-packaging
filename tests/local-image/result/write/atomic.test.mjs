import { test, expect } from "@jest/globals";
import method from "../../../../src/local-image/result/write/atomic.mjs";

test("exposes the write image results atomically method", () =>
  expect(typeof method).toBe("function"));
