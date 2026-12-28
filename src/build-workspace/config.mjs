import path from "node:path";

export default async function loadWorkspaceConfig({ root, environment, readEnv, has, parse }) {
  const configFile = readEnv("BUILD_CONFIG", path.join(root, "config/el10-x86_64.env"));
  if (!(await has(configFile))) throw new Error(`build config does not exist: ${configFile}`);
  const config = { ...(await parse(configFile)), ...environment };
  return { configFile, config };
}
