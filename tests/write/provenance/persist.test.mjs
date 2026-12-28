import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import persistProvenance from "../../../src/write/provenance/persist.mjs";

test("writes provenance files and signs the document", async () => {
  const createDir = jest.fn(async () => {});
  const writeFile = jest.fn(async () => {});
  const sign = jest.fn(async () => {});
  const provenance = { schema: 1, record: { run: "run-1" } };
  const environment = { GPG_TTY: "/dev/tty" };
  const executeInteractive = jest.fn();
  const warn = jest.fn();
  const readEnv = jest.fn();
  await persistProvenance({
    outputDir: "/output",
    checksums: "a package.rpm\n",
    provenance,
    createDir,
    writeFile,
    sign,
    readEnv,
    environment,
    executeInteractive,
    warn,
  });
  const provenanceFile = path.join("/output", "provenance.json");
  expect(createDir).toHaveBeenCalledWith("/output", { recursive: true });
  expect(writeFile).toHaveBeenNthCalledWith(
    1,
    path.join("/output", "checksums.sha256"),
    "a package.rpm\n",
  );
  expect(writeFile).toHaveBeenNthCalledWith(
    2,
    provenanceFile,
    `${JSON.stringify(provenance, null, 2)}\n`,
  );
  expect(sign).toHaveBeenCalledWith({
    readEnv,
    environment,
    executeInteractive,
    provenanceFile,
    warn,
  });
});
