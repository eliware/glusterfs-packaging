import runLifecycle from "../../../conductor/kubernetes/lifecycle.mjs";

export default function runKubernetesContainerProcess({ image, script }) {
  const target = process.env.IMAGE_DISTRIBUTION;
  if (!target || target !== process.env.CONDUCTOR_SMOKE_DISTRIBUTION)
    throw new Error("Smoke-3 target distribution is missing or conflicting");
  return runLifecycle({
    image,
    script,
    format: process.env.PACKAGE_FORMAT,
    target,
    runId: process.env.CONDUCTOR_RUN_ID,
  });
}
