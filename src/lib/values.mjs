import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";
export const execFileAsync = promisify(execFile);
export const repoRoot =
  process.env.REPO_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
