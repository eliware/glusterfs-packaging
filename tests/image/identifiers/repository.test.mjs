import { test, expect } from "@jest/globals";
import { IMAGE_REPOSITORY } from "../../../src/image/identifiers/repository.mjs";

test("defines the image repository", () => expect(IMAGE_REPOSITORY).toContain("gluster"));
