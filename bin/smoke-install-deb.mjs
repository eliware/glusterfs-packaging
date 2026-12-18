#!/usr/bin/env node
import { default as env } from "../src/lib/env.mjs";
import { default as run } from "../src/lib/run.mjs";
import writePackageSmokeValidation from "../src/package/smoke-validation.mjs";
import buildDebSmokeLifecycle from "../src/package/smoke/deb-lifecycle.mjs";

const smokeMount = "/" + ["tmp", "gluster-smoke"].join("/");
const smokeBrick = "/" + ["var", "lib", "gluster-smoke", "brick"].join("/");
const runtime = env("CONTAINER_RUNTIME", "docker");
const repoDir = env("REPO_DIR");
const target = env("SMOKE_OS", "debian-bookworm");
const resultFile = env("SMOKE_RESULT", "");
const conductorRunId = env("CONDUCTOR_RUN_ID");
if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");
const targets = {
  "debian-bookworm": {
    label: "Debian 12 (bookworm)",
    image: "debian:12-slim",
  },
  "ubuntu-noble": {
    label: "Ubuntu 24.04 (noble)",
    image: "ubuntu:24.04",
  },
};
const selected = targets[target];
if (!repoDir) throw new Error("REPO_DIR is required");
if (!selected) throw new Error("unknown DEB smoke target: " + target);

const lifecycle = buildDebSmokeLifecycle({ mountPath: smokeMount, brickPath: smokeBrick });

const result = {
  id: target,
  label: selected.label,
  image: selected.image,
  package_format: "deb",
  package_core: { status: "not-tested" },
};
try {
  await run(runtime, [
    "run",
    "--rm",
    "--privileged",
    "--volume",
    repoDir + ":/repo:ro",
    selected.image,
    "bash",
    "-euc",
    lifecycle,
  ]);
  result.package_core = { status: "passed" };
} catch (error) {
  result.package_core = { status: "failed", detail: error.message };
  if (resultFile)
    await writePackageSmokeValidation({
      resultFile,
      record: {
        run_id: conductorRunId,
        generated: new Date().toISOString(),
        package_format: "deb",
        repository_integrity: {
          status: "not-tested",
          detail: "verified by the conductor after publication",
        },
        provenance_verification: {
          status: "not-tested",
          detail: "generated and verified by the conductor after publication",
        },
        checks: {
          install: { status: "failed" },
          service_start: { status: "failed" },
          volume_create_mount: { status: "failed" },
          file_lifecycle: { status: "failed" },
          volume_unmount_delete: { status: "failed" },
          service_shutdown: { status: "failed" },
        },
        distributions: [result],
      },
    });
  throw error;
}
await writePackageSmokeValidation({
  resultFile,
  record: {
    run_id: conductorRunId,
    generated: new Date().toISOString(),
    package_format: "deb",
    repository_integrity: {
      status: "not-tested",
      detail: "verified by the conductor after publication",
    },
    provenance_verification: {
      status: "not-tested",
      detail: "generated and verified by the conductor after publication",
    },
    checks: {
      install: { status: "passed" },
      service_start: { status: "passed" },
      volume_create_mount: { status: "passed" },
      file_lifecycle: { status: "passed" },
      volume_unmount_delete: { status: "passed" },
      service_shutdown: { status: "passed" },
    },
    distributions: [result],
  },
});
console.log("DEB smoke test passed for " + target);
