import assert from "node:assert/strict";
import { hash } from "node:crypto";
import exchangeStorage from "./exchange.mjs";
import workspace from "./workspace.mjs";
import compile from "./compile.mjs";
import list from "../../workflow/candidate-files.mjs";

export default async function execute(options) {
  const {
    lane,
    fields,
    requestId,
    attempt,
    conductorRevision,
    buildArgs,
    output,
    run,
    mkdir,
    rm,
    readFile,
    readdir,
    inspect,
    record,
    signal,
    verifyAuthority,
    verifyStorage = exchangeStorage,
    build = compile,
    cache = workspace,
  } = options;
  verifyStorage();
  assert.match(lane.id, /^epel10-(stable|rolling)$/);
  assert.equal(lane.id, "epel10-" + fields.channel);
  assert.match(fields.conductor_run_id, /^\d+$/);
  assert.match(requestId, /^\d+$/);
  assert(Number.isSafeInteger(attempt) && attempt > 0);
  const root = "/workspace/build";
  const check = async () => {
    signal?.throwIfAborted();
    await verifyAuthority();
    verifyStorage();
  };
  const identity = {
    run_id: fields.conductor_run_id,
    bundle_sha256: hash("sha256", JSON.stringify([conductorRevision, buildArgs])),
  };
  await check();
  await record(identity);
  await mkdir(root);
  try {
    const save = await cache({ ...options, root, check });
    const env = {
      PATH: process.env.PATH,
      ...Object.fromEntries(
        buildArgs.map((arg) => [arg.split("=")[0], arg.slice(arg.indexOf("=") + 1)]),
      ),
    };
    await check();
    await build({ root, env, signal, logFile: output + ".log" });
    await check();
    const regular = async (file) => {
      const info = await inspect(file);
      assert(info.isFile() && info.nlink === 1, "invalid RPM output");
      return info;
    };
    const source = root + "/output";
    assert((await inspect(source)).isDirectory());
    const files = await list({ root: source, readdir, stat: regular, readFile });
    for (const file of files)
      assert(
        /^(?:[\w.+~-]+[.]rpm|SHA256SUMS|repodata\/(?:repomd[.]xml|[a-f0-9]{64}-(primary|other|filelists)\.xml\.zst))$/.test(
          file.name,
        ),
        "unexpected package path",
      );
    const expected = files.map((f) => f.sha256 + "  ./" + f.name).sort();
    assert((await regular(root + "/hashes")).size <= 2097152, "Invalid build checksum list");
    const observed = (await readFile(root + "/hashes", "utf8")).trimEnd().split("\n").sort();
    assert.deepEqual(observed, expected, "package export hashes differ");
    await check();
    await mkdir(output);
    await run("rsync", ["-a", source + "/", output + "/"], { signal });
    await run("sha256sum", ["--check", "--quiet", root + "/hashes"], { cwd: output, signal });
    await check();
    await save();
    return identity;
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
