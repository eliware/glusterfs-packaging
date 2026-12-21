import { expect, test } from "@jest/globals";
import createConductorDefaults from "../../../src/conductor/dependencies/defaults.mjs";

test("provides the conductor runtime collaborators", () => {
  expect(createConductorDefaults()).toMatchObject({
    run: expect.any(Function),
    resolveRunContext: expect.any(Function),
  });
});
