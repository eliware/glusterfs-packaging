import { test, expect } from "@jest/globals";
import method from "../../../../src/image/identifiers/image/names.mjs";

test("exposes the image names method", () => expect(typeof method).toBe("function"));
