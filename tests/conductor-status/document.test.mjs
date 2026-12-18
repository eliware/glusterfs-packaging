import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/document.mjs";
import { default as createStatusDocument } from "../../src/conductor-status/document.mjs";

test("exports the status document builder through the public module", () =>
  expect(createStatusDocument).toBe(method));
