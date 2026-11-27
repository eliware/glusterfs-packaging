import { test, expect } from "@jest/globals";
import method from "../../../src/image/identifiers/stable-tags.mjs";

test("exposes the stable tag method", () => expect(typeof method).toBe("function"));
