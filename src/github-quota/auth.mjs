import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execFileAsync = promisify(execFile);
export default async function resolveToken(
  token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "",
  authenticate = async () =>
    (await execFileAsync("gh", ["auth", "token"], { timeout: 5000 })).stdout.trim(),
) {
  if (token) return token;
  try {
    return await authenticate();
  } catch {
    // GitHub permits anonymous requests with a smaller quota.
    return "";
  }
}
