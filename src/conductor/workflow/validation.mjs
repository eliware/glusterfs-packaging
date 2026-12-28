import validateWorkflowIdentity from "./validation/identity.mjs";
import validateWorkflowPackage from "./validation/package.mjs";

export default function validatePackageWorkflow(environment) {
  const identity = validateWorkflowIdentity(environment);
  const packageDetails = validateWorkflowPackage(environment);
  return {
    ...identity,
    ...packageDetails,
  };
}
