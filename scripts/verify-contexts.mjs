import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import createPackageBuildContext from "../src/conductor/package/build-context.mjs";
import createImageBuildContext from "../src/conductor/image/buildkit/context.mjs";
import exists from "../src/lib/exists.mjs";
import run from "../src/lib/run.mjs";

const sourceRoot = path.resolve(import.meta.dirname, "..");
const root = await mkdtemp(path.join(await realpath(tmpdir()), "fresh-contexts-"));
const targets = [
  { format: "rpm", distribution: "centos-stream" },
  { format: "rpm", distribution: "rocky" },
  { format: "rpm", distribution: "alma" },
  { format: "rpm", distribution: "oracle" },
  { format: "deb", distribution: "debian", suite: "bookworm" },
  { format: "deb", distribution: "ubuntu", suite: "noble" },
];

async function checkPackage(lane) {
  const { distribution, format, suite } = lane;
  const { context, dockerfile } = await createPackageBuildContext({
    sourceRoot,
    contextRoot: path.join(root, distribution, "package"),
    lane,
    mkdir,
    cp,
    rm,
    exists,
  });
  const config = format === "deb" ? distribution + "-" + suite + "-amd64" : "el10-x86_64";
  const env = {
    PACKAGE_FORMAT: format,
    BUILD_CONFIG: path.join(context, "config", config + ".env"),
  };
  const options = { cwd: context, env, capture: true };
  const isolated = ["--permission", "--allow-fs-read=" + context];
  assert.match(await readFile(dockerfile, "utf8"), /node \/packaging\/bin\/build-ram-package\.mjs/);
  // Stop at the first input check after Node loads the real launcher and lane configuration.
  await assert.rejects(
    run(process.execPath, [...isolated, "bin/build-ram-package.mjs"], options),
    (error) => {
      assert.equal(error.code, 1);
      assert.match(error.stderr, /^Error: SOURCE_COMMIT is required$/m);
      return true;
    },
  );
  const launcher = "bin/build-" + format + "s.mjs";
  // Deny writes and child processes after the real entrypoint reads its configuration.
  await assert.rejects(run(process.execPath, [...isolated, launcher], options), (error) => {
    assert.match(error.stderr, /ERR_ACCESS_DENIED/);
    return true;
  });
  const modules = ["./src/package-build/" + format + "s.mjs", "./src/lib/run.mjs"];
  if (format === "deb") modules.push("./src/make/apt-repository.mjs");
  await run(
    process.execPath,
    [
      ...isolated,
      "--input-type=module",
      "-e",
      "for (const file of process.argv.slice(1)) await import(file)",
      ...modules,
    ],
    options,
  );
  // A missing dependency must fail before the input check in a new process.
  await rm(path.join(context, "src/lib/sanitize-log.mjs"));
  await assert.rejects(
    run(process.execPath, [...isolated, "bin/build-ram-package.mjs"], options),
    (error) => {
      assert.match(error.stderr, /ERR_MODULE_NOT_FOUND.*sanitize-log.mjs/);
      return true;
    },
  );
  await assert.rejects(run(process.execPath, [...isolated, launcher], options), (error) => {
    assert.match(error.stderr, /ERR_MODULE_NOT_FOUND.*sanitize-log.mjs/);
    return true;
  });
  console.log(
    "Package imports passed and the negative test detected the missing sanitizer.",
    distribution,
  );
}

async function checkImage(lane) {
  const { distribution } = lane;
  const packageRepositoryRoot = path.join(root, distribution, "repository");
  const packageSigningKeyRoot = path.join(root, distribution, "keys");
  await mkdir(packageRepositoryRoot, { recursive: true });
  await mkdir(packageSigningKeyRoot, { recursive: true });
  const { context, dockerfile } = await createImageBuildContext({
    sourceRoot,
    contextRoot: path.join(root, distribution, "image"),
    lane,
    distribution,
    packageRepositoryRoot,
    packageSigningKeyRoot,
  });
  const recipe = await readFile(dockerfile, "utf8");
  for (const [, file] of recipe.matchAll(/^COPY (?!--)(\S+) /gm))
    assert(await exists(path.join(context, file)), file);
  const result = await run(
    process.execPath,
    ["bin/gluster-bootstrap.mjs", process.execPath, "--version"],
    { cwd: context, env: {}, capture: true },
  );
  assert.equal(result.stdout.trim(), process.version);
  console.log("Image inputs passed.", distribution);
}

try {
  for (const lane of targets) {
    await checkPackage(lane);
    await checkImage(lane);
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
