import runKubernetesContainerProcess from "./kubernetes-process.mjs";
import runLocalContainerProcess from "./local-process.mjs";

export default function runContainerProcess(input) {
  if (process.env.KUBERNETES_SERVICE_HOST) return runKubernetesContainerProcess(input);
  return runLocalContainerProcess(input);
}
