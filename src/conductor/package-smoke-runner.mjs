import executeSmoke from "./package-smoke/execute.mjs";
export default function createPackageSmokeRunner({ services, runtime }) {
  return async (input) => {
    await runtime.verifyAuthority();
    try {
      const file = await executeSmoke(services, input, runtime.signal);
      await runtime.verifyAuthority();
      return JSON.parse(await services.readFile(file, "utf8"));
    } catch (error) {
      if (!runtime.signal?.aborted) error.terminalSmokeFailure = true;
      throw error;
    }
  };
}
