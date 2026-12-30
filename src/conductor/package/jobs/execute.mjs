import assert from "node:assert/strict";
import path from "node:path";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import exchangeStorage from "./exchange.mjs";
import manifest from "./manifest.mjs";
import monitor from "./monitor.mjs";
import list from "../../workflow/candidate-files.mjs";

const hash = (data) => createHash("sha256").update(data).digest("hex");
export default async function execute(options) {
  const {
    lane,
    fields,
    buildArgs,
    requestId,
    attempt,
    conductorRevision,
    context,
    output,
    run,
    mkdir,
    writeFile,
    readFile,
    rename,
    readdir,
    inspect,
    record,
    rm,
  } = options;
  const verify = options.verifyStorage ?? exchangeStorage;
  const expectedSource = verify();
  const root = path.join(
    path.dirname(fields.candidate_dir),
    "package-" + requestId + "-" + attempt,
  );
  const input = root + "/input";
  const exchange = root + "/output";
  const archive = input + "/context.tar";
  const source = exchange + "/packages";
  await mkdir(root);
  await mkdir(input);
  await mkdir(exchange);
  verify();
  await run("tar", ["-cf", archive, "-C", context, "."]);
  const bundle = hash(await readFile(archive));
  const identity = hash(
    JSON.stringify([
      lane.id,
      fields.conductor_run_id,
      requestId,
      attempt,
      conductorRevision,
      buildArgs,
      bundle,
    ]),
  );
  const job = manifest({ ...options, expectedSource, identity, bundle });
  verify();
  await writeFile(exchange + "/request", identity, { flag: "wx" });
  const ids = await monitor({
    ...options,
    job,
    sleep,
    record: (ids) => {
      verify();
      return record({ ...ids, bundle_sha256: bundle, run_id: fields.conductor_run_id });
    },
    authorize: async (writer) => {
      verify();
      await writeFile(input + "/permit", writer, { flag: "wx" });
      await rename(input + "/permit", input + "/writer");
    },
    saveLog: (log) => {
      verify();
      return writeFile(output + ".log", log, { flag: "wx" });
    },
  });
  verify();
  const regular = async (file) => {
    const info = await inspect(file);
    assert(info.isFile() && info.nlink === 1, "invalid file in package exchange");
    return info;
  };
  const read = async (file) => {
    assert((await regular(file)).size <= 2097152);
    return readFile(file, "utf8");
  };
  assert.equal(
    await read(exchange + "/complete"),
    [ids.job_uid, ids.pod_uid, identity, ""].join("\n"),
    "stale package completion",
  );
  assert((await inspect(source)).isDirectory());
  const files = await list({ root: source, readdir, stat: regular, readFile });
  for (const file of files) {
    assert(
      lane.format === "rpm"
        ? /^(?:[\w.+~-]+[.]rpm|SHA256SUMS|repodata\/(?:repomd[.]xml|[a-f0-9]{64}-(primary|other|filelists)\.xml\.zst))$/.test(
            file.name,
          )
        : /^(?:pool\/(?:[\w.+~-]+\/)*[\w.+~-]+\.deb|dists\/stable\/(?:Release|main\/binary-amd64\/Packages(?:\.(?:gz|xz))?))$/.test(
            file.name,
          ),
      "unexpected package path",
    );
  }
  const expected = files.map((f) => f.sha256 + "  ./" + f.name).sort();
  const observed = (await read(exchange + "/hashes")).trimEnd().split("\n").sort();
  assert.deepEqual(observed, expected, "package export hashes differ");
  await options.verifyAuthority();
  verify();
  await rename(source, output);
  verify();
  await rm(root, { recursive: true, force: true });
  return { ...ids, bundle_sha256: bundle, run_id: fields.conductor_run_id };
}
