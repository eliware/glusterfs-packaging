#!/usr/bin/env node
import buildPackageWorkflow from "../src/conductor/workflow/package.mjs";

await buildPackageWorkflow().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
