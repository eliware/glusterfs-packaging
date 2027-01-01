import { test, expect, jest } from "@jest/globals";
import writers from "../../src/conductor/provenance-writers.mjs";
test("keeps the original Job identity during recovery", async () => {
  const writePackage = jest.fn();
  const api = writers({ runId: "222", writePackage });
  expect(Object.keys(api)).toEqual(["writeProvenance"]);
  await api.writeProvenance("lane", "candidate", {}, "validation");
  await api.writeProvenance(
    "lane",
    "candidate",
    { build: { inputs: { job: { run_id: "111" } } } },
    "validation",
    [],
  );
  expect(writePackage.mock.calls.map(([record]) => record.runId)).toEqual(["222", "111"]);
});
