import path from "node:path";

const required = (environment, name) => {
  const value = environment[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
};

export default function validateWorkflowIdentity(environment) {
  const sourceRoot = path.resolve(required(environment, "WORKFLOW_SOURCE_ROOT"));
  const outputRoot = path.resolve(required(environment, "WORKFLOW_OUTPUT_DIR"));
  const workflowRevision = required(environment, "GITHUB_SHA");
  const conductorRevision = required(environment, "CONDUCTOR_REVISION");
  const requestId = required(environment, "REQUEST_ID");
  const runId = required(environment, "GITHUB_RUN_ID");
  const attempt = Number(required(environment, "GITHUB_RUN_ATTEMPT"));
  if (!/^[a-f0-9-]{36}$/.test(requestId)) throw new Error("REQUEST_ID must be a UUID");
  if (!Number.isSafeInteger(attempt) || attempt < 1)
    throw new Error("GITHUB_RUN_ATTEMPT must be a positive integer");
  if (!/^[a-f0-9]{40}$/.test(workflowRevision) || !/^[a-f0-9]{40}$/.test(conductorRevision))
    throw new Error("workflow and conductor revisions must be full commit SHAs");
  return { sourceRoot, outputRoot, workflowRevision, conductorRevision, requestId, runId, attempt };
}
