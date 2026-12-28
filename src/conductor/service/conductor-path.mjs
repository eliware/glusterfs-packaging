import path from "node:path";

export default function resolveConductorPath({ override, environment, root }) {
  return (
    override || environment.CONDUCTOR_SERVICE_CONDUCTOR || path.join(root, "bin/conductor.mjs")
  );
}
