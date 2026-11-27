import { test, expect } from "@jest/globals";
import method from "../../../src/image/identifiers/rolling-tags.mjs";

test("exposes the rolling tag method", () => expect(typeof method).toBe("function"));
