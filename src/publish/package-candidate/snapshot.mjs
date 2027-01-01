import assert from "node:assert/strict";
import { hash } from "node:crypto";
import path from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, rm } from "node:fs/promises";
import loadFiles from "./snapshot/files.mjs";
import stageSnapshot from "./snapshot/stage.mjs";
import checkIdentity from "./identity.mjs";
import checkLayout from "./layout.mjs";

export default async function withSnapshot({ root, mode, candidate, pending, run, publish }) {
  const files = await loadFiles(root);
  const json = (name) => JSON.parse(files.get(name).data);
  if (process.env.PACKAGE_PROOF_HASH)
    assert.equal(
      hash("sha256", JSON.stringify([json("build-proof.json"), json("validation.json")])),
      process.env.PACKAGE_PROOF_HASH,
    );
  const { lane, result, outputs } = checkIdentity({ json, files, mode, candidate, pending });
  const { publicFiles, packages, rpm } = checkLayout({ files, json, lane, outputs });
  const scratch = await mkdtemp(path.join(tmpdir(), "package-"));
  try {
    await stageSnapshot({ scratch, files, publicFiles, packages, rpm, run });
    return await publish(scratch, result);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
