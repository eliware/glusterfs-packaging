import assert from "node:assert/strict";
import { hash } from "node:crypto";
import path from "node:path";
import { mkdir, writeFile, copyFile, readFile } from "node:fs/promises";
import verifyProof from "../../../verify/build-proof.mjs";
export default async function stageSnapshot({
  scratch,
  files,

  result,
  publicFiles,
  packages,
  rpm,
  run,
}) {
  assert.equal(rpm, true);
  const target = path.join(scratch, "rpm");
  for (const name of [
    "build-proof.json",
    "build-proof.json.asc",
    ".packages-signed",
    "validation.json",
    "smoke-2.json",
    ".provenance-record.json",
  ])
    await writeFile(path.join(scratch, name), files.get(name).data);
  await verifyProof({ candidateDir: scratch, run });
  for (const name of publicFiles) {
    const destination = path.join(target, name);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, files.get(name).data);
  }
  const verify = (...names) =>
    run("gpg", ["--batch", "--verify", ...names.map((name) => path.join(target, name))], {
      sensitive: true,
    });

  await verify("SHA256SUMS.asc", "SHA256SUMS");
  await verify("repodata/repomd.xml.asc", "repodata/repomd.xml");
  const copy = path.join(scratch, "unsigned.rpm");
  for (const output of packages) {
    await copyFile(path.join(target, output.path), copy);
    await run("rpm", ["--delsign", copy], { capture: true });
    const bytes = await readFile(copy);
    assert.equal(hash("sha256", bytes), output.sha256);
    assert.equal(bytes.length, output.size);
  }
  await writeFile(path.join(scratch, "result.json"), JSON.stringify({ ...result, build_log: "" }));
}
