import { expect, test } from "@jest/globals";
import resolveRpmSmokeTargets from "../../../src/package/smoke/targets.mjs";

const targets = [{ id: "baseline" }, { id: "alternate" }];

test("loads all targets or selects the requested target", async () => {
  const readFile = async () => JSON.stringify(targets);
  await expect(
    resolveRpmSmokeTargets({ matrixFile: "/matrix", selectedId: "", readFile }),
  ).resolves.toEqual(targets);
  await expect(
    resolveRpmSmokeTargets({ matrixFile: "/matrix", selectedId: "alternate", readFile }),
  ).resolves.toEqual([targets[1]]);
});

test("rejects unknown targets", async () => {
  await expect(
    resolveRpmSmokeTargets({
      matrixFile: "/matrix",
      selectedId: "unknown",
      readFile: async () => JSON.stringify(targets),
    }),
  ).rejects.toThrow("unknown smoke-test target");
});
