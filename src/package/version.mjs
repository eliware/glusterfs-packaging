import { readFileSync } from "node:fs";
import path from "node:path";

const packageFile = path.resolve(import.meta.dirname, "../../package.json");

export default function packageVersion(contents = readFileSync(packageFile, "utf8")) {
  const packageJson = JSON.parse(contents);
  if (typeof packageJson.version !== "string" || !packageJson.version.trim())
    throw new Error(`package.json is missing a valid version: ${packageFile}`);
  return packageJson.version;
}
