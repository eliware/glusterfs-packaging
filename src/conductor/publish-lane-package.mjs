import exchange from "./package/jobs/exchange.mjs";
import { hash } from "node:crypto";
import path from "node:path";

export default async function publishLanePackage({
  lane,
  verifyStorage = exchange,
  candidate,
  dryRun,
  skipPublication,
  packageCheckpoint,
  packageRecord,
  checkpoint,
  repoRoot,
  enqueuePublication,
  mkdir,
  runInteractive,
  appendFile,
  log,
  saveStageCheckpoint,
  notifyConductor,
  run,
}) {
  if (candidate && !dryRun && !skipPublication) {
    await enqueuePublication(lane.id, async () => {
      verifyStorage();
      const publicationLog = path.join(candidate, "logs", "publication.log");
      await mkdir(path.dirname(publicationLog), { recursive: true });
      try {
        await runInteractive(
          "node",
          [
            path.join(repoRoot, "bin/publish-package-candidate.mjs"),
            lane.channel,
            `${lane.id}-${lane.version}`,
            candidate,
          ],
          {
            env: {
              ...process.env,
              PUBLICATION_DEBUG_LOG: publicationLog,
              PACKAGE_PROOF_HASH: packageRecord?.build?.build
                ? hash(
                    "sha256",
                    JSON.stringify([
                      packageRecord.build.build,
                      packageRecord.validation,
                      packageRecord.smoke2,
                    ]),
                  )
                : "",
            },
            silent: true,
            logFile: publicationLog,
          },
        );
      } catch (error) {
        verifyStorage();
        await appendFile(
          publicationLog,
          `[conductor] ${new Date().toISOString()} publication failed exit=${error.code ?? "unknown"} signal=${error.signal ?? "none"}\n` +
            `command=${error.command ?? "node"} ${(error.args ?? []).join(" ")}\n` +
            `stderr=${error.stderr || "<empty>"}\nstdout=${error.stdout || "<empty>"}\n`,
        ).catch(() => {});
        throw error;
      }
    });
    log(`${lane.id}: packages published`);
    if (lane.format === "rpm" && packageRecord) {
      const metadata = path.join(
        candidate,
        ["buildkit", "kubernetes"].includes(packageRecord.build?.build?.provider)
          ? "repodata/repomd.xml"
          : "rpm/repodata/repomd.xml",
      );
      packageRecord = {
        ...packageRecord,
        rpm_metadata_sha256: (await run("sha256sum", [metadata], { capture: true })).stdout.split(
          /\s+/,
        )[0],
      };
    }
  } else if (!packageCheckpoint)
    log(`${lane.id}: publication skipped`, dryRun ? "dry-run" : "no-publish");
  if (!packageRecord) return checkpoint;
  const publishedCheckpoint = { ...checkpoint, package: packageRecord };
  delete publishedCheckpoint.package_candidate;
  if (!dryRun) verifyStorage();
  await saveStageCheckpoint(lane, publishedCheckpoint);
  await notifyConductor({
    title: `${lane.id} package checkpoint passed`,
    description: "Package build, smoke test, provenance, signing, and publication completed.",
    status: "success",
    fields: [
      { name: "Version", value: lane.version },
      { name: "Format", value: lane.format },
      { name: "Source", value: lane.sourceCommit.slice(0, 12) },
    ],
  });
  return publishedCheckpoint;
}
