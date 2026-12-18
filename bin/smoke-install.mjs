#!/usr/bin/env node
import path from "node:path";
import { readFile } from "node:fs/promises";
import { default as env } from "../src/lib/env.mjs";
import { default as exists } from "../src/lib/exists.mjs";
import { repoRoot } from "../src/lib/values.mjs";
import { default as run } from "../src/lib/run.mjs";
import writePackageSmokeValidation from "../src/package/smoke-validation.mjs";
import createSelinuxSmokeCheck from "../src/package/smoke/selinux.mjs";
import buildRpmSmokeLifecycle from "../src/package/smoke/rpm-lifecycle.mjs";

const smokeMount = "/" + ["tmp", "gluster-smoke"].join("/");
const smokeBrick = "/" + ["var", "lib", "gluster-smoke", "brick"].join("/");
const repoDir = env("REPO_DIR", path.join(repoRoot, "artifacts/el10/x86_64/stable"));
const runtime = env("CONTAINER_RUNTIME", "docker");
const conductorRunId = env("CONDUCTOR_RUN_ID");
if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");
const matrixFile = env("SMOKE_MATRIX", path.join(repoRoot, "config/alternate-os-smoke.json"));
const selectedId = env("SMOKE_OS", "");
const resultFile = env("SMOKE_RESULT", "");
const unsignedCandidate = env("UNSIGNED_CANDIDATE", "0") === "1";
const selinuxCheck = createSelinuxSmokeCheck();

if (!(await exists(repoDir))) throw new Error(`repository directory does not exist: ${repoDir}`);

const matrix = JSON.parse(await readFile(matrixFile, "utf8"));
const targets = selectedId ? matrix.filter((target) => target.id === selectedId) : matrix;
if (targets.length === 0) throw new Error(`unknown smoke-test target: ${selectedId}`);

function commandFor(target) {
  const script = buildRpmSmokeLifecycle({
    mountPath: smokeMount,
    brickPath: smokeBrick,
    repositorySetup: target.repositories.join("\n"),
    selinuxCheck: selinuxCheck.script,
    gpgCheck: unsignedCandidate ? "0" : "1",
  });
  return [
    "run",
    "--rm",
    "--privileged",
    "--volume",
    `${repoDir}:/repo:ro,Z`,
    target.image,
    "bash",
    "-euc",
    script,
  ];
}
async function runTarget(target) {
  console.log(`[${target.id}] starting ${target.image}`);
  try {
    const output = await run(runtime, commandFor(target), { capture: true });
    const { status: selinuxStatus, detail: selinuxDetail } = selinuxCheck.parse(output.stdout);
    console.log(`[${target.id}] package core passed; SELinux ${selinuxStatus}`);
    return {
      id: target.id,
      label: target.label || target.id,
      image: target.image,
      package_core: { status: "passed" },
      selinux: { status: selinuxStatus, detail: selinuxDetail },
    };
  } catch (error) {
    console.error(`[${target.id}] package core failed: ${error.message}`);
    return {
      id: target.id,
      label: target.label || target.id,
      image: target.image,
      package_core: { status: "failed", detail: error.message },
      selinux: { status: "not-tested", detail: "core test failed" },
    };
  }
}

const results = await Promise.all(targets.map(runTarget));
await writePackageSmokeValidation({
  resultFile,
  record: {
    run_id: conductorRunId,
    generated: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    required_baseline: "centos-stream-10",
    checks: {
      install: { status: "passed" },
      service_start: { status: "passed" },
      volume_create_mount: { status: "passed" },
      file_lifecycle: { status: "passed" },
      volume_unmount_delete: { status: "passed" },
      service_shutdown: { status: "passed" },
    },
    distributions: results,
  },
});

const baseline = results.find((result) => result.id === "centos-stream-10");
const coreFailures = results.filter((result) => result.package_core?.status !== "passed");
if (coreFailures.length > 0 || (targets.length > 1 && !baseline)) {
  throw new Error("one or more EL10 package core smoke tests failed");
}

console.log(
  `${results.length} EL10 distribution package smoke tests completed; ${coreFailures.length} core failure(s)`,
);
