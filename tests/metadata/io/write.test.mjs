import { test, expect } from "@jest/globals";
import method from "../../../src/metadata/io/write.mjs";

test("exposes the metadata write method", () => expect(typeof method).toBe("function"));
