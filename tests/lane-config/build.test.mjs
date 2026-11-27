import { test, expect } from "@jest/globals";
import method from "../../src/lane-config/build.mjs";

test("exposes the lane builder", () => expect(typeof method).toBe("function"));
