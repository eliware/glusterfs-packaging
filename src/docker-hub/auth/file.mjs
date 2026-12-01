import { existsSync } from "node:fs";
import dockerConfigFile from "./config/file.mjs";
export default function dockerAuthFile() {
  const file = dockerConfigFile();
  return existsSync(file) ? file : null;
}
