import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/document.mjs";
import { createStatusDocument } from "../../src/conductor-status.mjs";

test("exports the status document builder through the public module", () =>
  expect(createStatusDocument).toBe(method));
