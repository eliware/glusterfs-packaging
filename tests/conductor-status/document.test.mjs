import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/document.mjs";

test("exposes the create status documents method", () => expect(typeof method).toBe("function"));
