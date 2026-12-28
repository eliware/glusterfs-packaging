export default async function pushImage(image, runtime, runInteractive, warn = console.warn) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await runInteractive(runtime, ["push", image]);
      return;
    } catch (error) {
      if (attempt === 3) throw error;
      warn(`Image push failed for ${image}; retrying (${attempt}/3)`);
    }
  }
}
