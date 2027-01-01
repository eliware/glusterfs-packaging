import { test, expect } from "@jest/globals";
import { METADATA_VERSION } from "../../../src/metadata/version/value.mjs";

test("provides the metadata version", () => expect(METADATA_VERSION).toBeDefined());
