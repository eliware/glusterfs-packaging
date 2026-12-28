import path from "node:path";

export default async function preparePackageWorkflowOutput({ outputRoot, makeDirectory }) {
  await makeDirectory(path.dirname(outputRoot), { recursive: true });
  return `${outputRoot}.build.log`;
}
