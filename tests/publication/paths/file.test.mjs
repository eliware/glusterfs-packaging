import { test, expect } from "@jest/globals";
import method from "../../../src/publication/paths/file.mjs";

test("exposes the publication file path", () => expect(typeof method).toBe("function"));
