import createConductorStatusLifecycle from "./status/lifecycle.mjs";

export default function createConductorStatus(options, dependencies) {
  return createConductorStatusLifecycle(options, dependencies);
}
