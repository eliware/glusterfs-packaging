import assert from "node:assert/strict";
import { hash } from "node:crypto";
import path from "node:path";
import { tmpdir } from "node:os";
import { lstat, readdir, readFile, mkdtemp, rm } from "node:fs/promises";
import list from "../../conductor/workflow/candidate-files.mjs";
import stageSnapshot from "./snapshot/stage.mjs";
import checkIdentity from "./identity.mjs";
import checkLayout from "./layout.mjs";

export default async function withSnapshot({ root, mode, candidate, pending, run, publish }) {
  assert((await lstat(root)).isDirectory());
  const stat = async (file) => {
    const info = await lstat(file);
    assert.equal(info.nlink, 1, "Candidate contains a hard link");
    return info;
  };
  const entries = await list({ root, readdir, readFile, stat });
  const files = new Map(entries.map((file) => [file.name, file]));
  const json = (name) => JSON.parse(files.get(name).data);
  if (process.env.PACKAGE_PROOF_HASH)
    assert.equal(
      hash(
        "sha256",
        JSON.stringify([json("build-proof.json"), json("validation.json"), json("smoke-2.json")]),
      ),
      process.env.PACKAGE_PROOF_HASH,
    );
  const { lane, result, outputs } = checkIdentity({ json, files, mode, candidate, pending });
  const { publicFiles, packages, rpm } = checkLayout({ files, json, lane, outputs });
  const scratch = await mkdtemp(path.join(tmpdir(), "package-"));
  try {
    await stageSnapshot({ scratch, files, lane, result, publicFiles, packages, rpm, run });
    return await publish(scratch, result);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
