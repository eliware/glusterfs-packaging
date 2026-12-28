const required = (environment, name) => {
  const value = environment[name];
  if (!value) throw new Error(`${name} is required for isolated smoke Jobs`);
  return value;
};

export default function readSmokeJobEnvironment(environment) {
  const namespace = required(environment, "CONDUCTOR_SMOKE_NAMESPACE");
  const pvcName = required(environment, "CONDUCTOR_SMOKE_PVC");
  const workspacePvcSubPath = required(environment, "CONDUCTOR_WORKSPACE_PVC_SUBPATH");
  const resultPvcSubPath = required(environment, "CONDUCTOR_SMOKE_RESULT_PVC_SUBPATH");
  const fuseDeviceName = required(environment, "CONDUCTOR_SMOKE_FUSE_DEVICE");
  if (!/^[a-z0-9](?:[-a-z0-9.]*[a-z0-9])?\/[a-z0-9](?:[-a-z0-9.]*[a-z0-9])?$/.test(fuseDeviceName))
    throw new Error("CONDUCTOR_SMOKE_FUSE_DEVICE must use the domain/resource format");
  let nodeSelector;
  try {
    nodeSelector = JSON.parse(required(environment, "CONDUCTOR_SMOKE_NODE_SELECTOR"));
  } catch {
    throw new Error("CONDUCTOR_SMOKE_NODE_SELECTOR must be a JSON object");
  }
  if (typeof nodeSelector !== "object" || Array.isArray(nodeSelector) || !nodeSelector)
    throw new Error("CONDUCTOR_SMOKE_NODE_SELECTOR must be a JSON object");
  return {
    namespace,
    pvcName,
    workspacePvcSubPath,
    resultPvcSubPath,
    fuseDeviceName,
    nodeSelector,
  };
}
