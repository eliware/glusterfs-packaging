import { fileURLToPath } from "node:url";
import runCli from "../src/audit-ghcr-catalog/cli.mjs";
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await runCli();
}
