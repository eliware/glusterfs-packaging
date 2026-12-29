import { createHash } from "node:crypto";
import verifyOutput from "../../../conductor/run/package/buildkit/verify/output.mjs";
import verifyDeb from "../../../conductor/run/package/buildkit/verify/deb-metadata.mjs";

export default function validateFiles({ files, format, environment }) {
  const env = environment;
  if (env.LOCAL_PACKAGE_BUILD !== "1" || env.CONDUCTOR_SMOKE_STAGE) {
    const json = (name) => JSON.parse(files.find((file) => file.name === name).data);
    const bundle = json("bundle.json");
    const proof = json("result.json").build;
    verifyOutput({
      files,
      bundle,
      proof,
      expected: {
        lane: env.CONDUCTOR_SMOKE_LANE,
        request_id: env.CONDUCTOR_SMOKE_REQUEST_ID,
        attempt: Number(env.CONDUCTOR_SMOKE_ATTEMPT),
      },
    });
    const digest =
      "sha256:" + createHash("sha256").update(JSON.stringify(bundle.files)).digest("hex");
    if (
      proof.lane !== bundle.lane ||
      proof.request_id !== bundle.request_id ||
      proof.attempt !== bundle.attempt ||
      digest !== env.CONDUCTOR_SMOKE_CANDIDATE_DIGEST ||
      JSON.stringify(proof.outputs) !== JSON.stringify(bundle.files) ||
      proof.source_commit !== env.CONDUCTOR_SOURCE_REVISION ||
      proof.inputs.format !== format
    )
      throw new Error("Package candidate identity mismatch");
  } else if (format === "rpm") {
    const actual = files
      .filter((file) => file.name.endsWith(".rpm"))
      .map((file) => file.sha256 + "  " + file.name)
      .sort();
    const sums = files
      .find((file) => file.name === "SHA256SUMS")
      .data.toString()
      .trim()
      .split("\n")
      .sort();
    if (!actual.length || JSON.stringify(actual) !== JSON.stringify(sums))
      throw new Error("Local RPM checksums do not match");
  }
  if (format === "deb") {
    const [distribution, suite] = env.SMOKE_DISTRIBUTION.split("-");
    const packageVersion = env.CONDUCTOR_SMOKE_STAGE
      ? JSON.parse(files.find((f) => f.name === "build-proof.json").data).inputs.package_version
      : env.PACKAGE_VERSION;
    verifyDeb({ files, lane: { distribution, suite, packageVersion } });
  }
}
