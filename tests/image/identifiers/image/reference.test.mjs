import { test, expect } from "@jest/globals";
import method from "../../../../src/image/identifiers/image/reference.mjs";

test("exposes the image reference method", () => expect(typeof method).toBe("function"));
