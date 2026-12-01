import { readFile } from "node:fs/promises";
import dockerConfigFile from "./file.mjs";
import parseDockerHubCredentials from "../credentials.mjs";

export default async function readDockerConfigCredentials() {
  try {
    return parseDockerHubCredentials(await readFile(dockerConfigFile(), "utf8"));
  } catch {
    return null;
  }
}
