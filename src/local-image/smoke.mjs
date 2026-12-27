import runLocalImageSmoke from "./smoke/runner.mjs";
import verifyLocalImageLabels from "./labels.mjs";
export default async function smokeTestLocalImage(config) {
  await runLocalImageSmoke(config);
  await verifyLocalImageLabels(config);
}
