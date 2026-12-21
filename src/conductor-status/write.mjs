import path from "node:path";
import { rename, writeFile } from "node:fs/promises";
import createStatusDocument from "./document.mjs";

export default async function writeLocalStatus({ directory, key, label, stage, runId, status }) {
  const file = path.join(directory, `local-${key.replace(/[^a-zA-Z0-9_.-]+/g, "-")}.json`);
  await writeFile(
    `${file}.tmp`,
    `${JSON.stringify(
      createStatusDocument({
        label,
        stage,
        runId,
        updated: new Date().toISOString(),
        status,
      }),
      null,
      2,
    )}\n`,
  );
  await rename(`${file}.tmp`, file);
}
