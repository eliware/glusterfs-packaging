import { expect, test } from "@jest/globals";
import parseWorkflowArguments from "../../src/dispatch-workflow/parse-arguments.mjs";

test("parses workflow flags and rejects missing required values", () => {
  const { args, required } = parseWorkflowArguments([
    "node",
    "script",
    "--workflow",
    "build.yml",
    "--artifact",
    "result",
  ]);
  expect(required("workflow")).toBe("build.yml");
  expect(args.get("artifact")).toBe("result");
  expect(() => required("missing")).toThrow("missing --missing");
});

test("ignores positional arguments and reports a flag without a value", () => {
  const { args, required } = parseWorkflowArguments(["node", "script", "positional", "--workflow"]);
  expect(args.has("positional")).toBe(false);
  expect(() => required("workflow")).toThrow("missing --workflow");
});
