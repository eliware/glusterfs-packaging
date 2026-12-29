import path from "node:path";
import { createHash } from "node:crypto";

const hash = (text) => createHash("sha256").update(text).digest("hex");
// These hashes identify the two complete unit templates in v11.2 and 8bed9a24f5ee.
const stable = "7dbf00bc66b472f5ac94f30eee5198156e5bbba24cf9c750930f4d1919bd72a4";
const rolling = "7eb39b63c8a17cdb0e51415ae9e65cb6cfeef33c96f542f4b67a7c63b72b3940";

export default async function adjustSystemd({ sourceDir, patchSeries, has, read, write }) {
  if (!(await has(patchSeries))) return;
  const series = await read(patchSeries, "utf8");
  if (!series.split("\n").includes("02-systemd-service.diff")) return;
  const units = await Promise.all(
    ["glusterd", "glustereventsd"].map((name) =>
      read(path.join(sourceDir, "extras/systemd", name + ".service.in"), "utf8"),
    ),
  );
  const revision = hash(units.join(""));
  if (revision === stable) return;
  if (revision !== rolling) throw new Error("Unexpected GlusterFS systemd units");
  const folder = path.dirname(patchSeries);
  const service = path.join(folder, "02-systemd-service.diff");
  const environment = path.join(folder, "03-systemd-environment-file.diff");
  const patch = await read(environment, "utf8");
  if (
    hash(patch) !== "d3786f97db40bd1c9855b8726980dd17335b5df1323c4d6fffca780490b3fa6d" ||
    hash(await read(service, "utf8")) !==
      "a8ac6f331a431ae1f77515bfc3bd774a86996a0bbfca7945b465205425f576c5"
  )
    throw new Error("Unexpected Debian systemd patches");
  await write(
    service,
    [
      "--- a/extras/systemd/glustereventsd.service.in",
      "+++ b/extras/systemd/glustereventsd.service.in",
      "@@ -11,6 +11,7 @@",
      " ExecReload=/bin/kill -SIGUSR2 $MAINPID",
      " KillMode=control-group",
      " PIDFile=/run/glustereventsd.pid",
      "+LimitNOFILE=65536",
      " ",
      " [Install]",
      " WantedBy=multi-user.target",
      "",
    ].join("\n"),
  );
  await write(environment, patch.replace("@localstatedir@/run/glusterd.pid", "/run/glusterd.pid"));
}
