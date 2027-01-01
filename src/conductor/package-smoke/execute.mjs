import smokeEnvironment from "./environment.mjs";
import path from "node:path";
export default async function executeSmoke(services, input, signal) {
  const file = path.join(input.candidateDir, "validation.json");
  await services.run(process.execPath, [path.join(services.repoRoot, "bin/smoke-test.mjs")], {
    signal,
    timeout: 120000,
    env: smokeEnvironment(input, file),
  });
  return file;
}
