import smokeEnvironment from "./package-smoke/environment.mjs";
import path from "node:path";
export default function createPackageSmokeRunner({ services, runtime }) {
  return async (input) => {
    const file = path.join(input.candidateDir, "validation.json");
    await runtime.verifyAuthority();
    try {
      await services.run(process.execPath, [path.join(services.repoRoot, "bin/smoke-test.mjs")], {
        signal: runtime.signal,
        timeout: 120000,
        env: smokeEnvironment(input, file),
      });
      await runtime.verifyAuthority();
      return JSON.parse(await services.readFile(file, "utf8"));
    } catch (error) {
      if (!runtime.signal?.aborted) error.terminalSmokeFailure = true;
      throw error;
    }
  };
}
