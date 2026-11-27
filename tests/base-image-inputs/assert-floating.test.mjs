import { test, expect } from "@jest/globals";
import method from "../../src/base-image-inputs/assert-floating.mjs";

test("exposes the floating image validator", () => expect(typeof method).toBe("function"));
