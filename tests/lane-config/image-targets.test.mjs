import { test, expect } from "@jest/globals";
import method from "../../src/lane-config/image-targets.mjs";

test("exposes the image target selector", () => expect(typeof method).toBe("function"));
