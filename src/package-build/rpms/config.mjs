import path from "node:path";
import resolveRpmBuildPaths from "./paths.mjs";

export default async function loadRpmBuildConfig({
  root,
  environment,
  readEnv,
  exists,
  parseEnvFile,
}) {
  const configFile = readEnv("BUILD_CONFIG", path.join(root, "config/el10-x86_64.env"));
  if (!(await exists(configFile))) throw new Error(`build config does not exist: ${configFile}`);
  const config = { ...(await parseEnvFile(configFile)), ...environment };
  return { config, ...resolveRpmBuildPaths({ root, config, readEnv }) };
}
