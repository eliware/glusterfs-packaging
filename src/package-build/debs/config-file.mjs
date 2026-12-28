import path from "node:path";

export default async function loadDebBuildConfig({ root, environment, readEnv, readConfig }) {
  const configFile = readEnv("BUILD_CONFIG", path.join(root, "config/debian-bookworm-amd64.env"));
  return { ...(await readConfig(configFile)), ...environment };
}
