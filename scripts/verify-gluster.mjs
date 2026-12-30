// Use disposable files to test the generated guard.
import assert from "node:assert/strict";
import fs from "node:fs";
import { hash } from "node:crypto";
import { spawnSync } from "node:child_process";
import manifest from "../src/conductor/package/jobs/manifest.mjs";
import exchange from "../src/conductor/package/jobs/exchange.mjs";

const base = fs.mkdtempSync("/dev/shm/gluster-check-");
const source = "fixture:/approved";
const identity = "a".repeat(64);
const trace = process.argv.includes("--trace");
const paths = ["/lane", "/input", "/exchange", "/workspace", "/work", "/results"];
const markerPaths = ["/lane/.lane", "/input/writer", "/exchange/request", "/exchange/complete"];
const info = base + "/mountinfo";
const snapshot = () =>
  paths
    .map((p) =>
      !(fs.statSync(base + p).mode & 0o400)
        ? [p, ...markerPaths.filter((f) => f.startsWith(p + "/"))]
        : [
            p,
            ...fs
              .readdirSync(base + p)
              .sort()
              .map((f) => p + "/" + f),
          ],
    )
    .flat()
    .map((p) => {
      const file = base + p;
      const stat = fs.statSync(file, { bigint: true });
      return [
        p,
        stat.mtimeNs,
        stat.ctimeNs,
        stat.isFile() ? hash("sha256", fs.readFileSync(file)) : "",
      ];
    });
const record = (dir, root) =>
  "42 1 0:7 /glusterfs-packaging/" +
  root +
  " " +
  base +
  dir +
  " rw shared:2 - fuse.glusterfs " +
  source +
  " rw";
const write = (path, value) => fs.writeFileSync(base + path, value);
let rejected = 0;
try {
  for (const p of paths) fs.mkdirSync(base + p);
  const rows = [record("/work", "exchange/workspaces"), record("/results", "exchange/results")];
  const verify = () =>
    exchange(
      { workspaceRoot: base + "/work", smokeResultRoot: base + "/results" },
      { GLUSTER_EXPECTED_SOURCE: source },
      { ...fs, readFileSync: () => fs.readFileSync(info, "utf8") },
    );
  for (const i of [0, 1]) {
    fs.writeFileSync(info, rows.with(i, rows[i].replace(source, "wrong:/volume")).join("\n"));
    assert.throws(verify, /Gluster mount/);
  }
  fs.writeFileSync(info, rows.join("\n"));
  assert.equal(verify(), source);
  for (const distribution of ["debian", "ubuntu", "epel10"])
    for (const channel of ["stable", "rolling"]) {
      const id = distribution + "-" + channel;
      for (const attempt of [1, 2]) {
        const builder = manifest({
          lane: { id, distribution },
          fields: { channel, conductor_run_id: "456" },
          requestId: "123",
          attempt,
          identity,
          expectedSource: source,
          buildArgs: [],
        }).spec.template.spec.containers[0];
        const env = {
          PATH: process.env.PATH,
          JOB_UID: "job",
          POD_UID: "pod",
          ...Object.fromEntries(builder.env.filter((e) => e.value).map((e) => [e.name, e.value])),
        };
        const prefix = "exchange/workspaces/456/package-123-" + attempt + "/";
        const mounts = [
          record("/lane", "builds/" + id),
          record("/input", prefix + "input"),
          record("/exchange", prefix + "output"),
        ];
        const markers = {
          "/lane/.lane": id,
          "/input/writer": "job:pod",
          "/exchange/request": identity,
        };
        for (const [p, v] of Object.entries(markers)) write(p, v);
        write("/exchange/complete", "job\npod\n" + identity + "\n");
        // Use temporary paths and stop before the first workspace write.
        const script = builder.command[2]
          .split("\ncd /workspace")[0]
          .replaceAll("/proc/self/mountinfo", info)
          .replace(/(?<!root \+ ")(?<=[" ])\/(lane|input|exchange|workspace)\b/g, base + "/$1")
          .replace("/opt/nodejs/26/current/bin/node", process.execPath);
        function probe(lines, diagnostic, command = script) {
          fs.writeFileSync(info, lines.join("\n"));
          const before = snapshot();
          const args = ["bash", "-c", command];
          const result = spawnSync(
            trace ? "strace" : args.shift(),
            trace ? ["-f", "-qq", "-o", base + "/trace", "-e", "trace=%file", ...args] : args,
            { env, encoding: "utf8", timeout: 5000 },
          );
          if (result.error) throw result.error;
          if (diagnostic) {
            assert.equal(result.status, 1, result.stderr);
            assert(result.stderr.includes(diagnostic), result.stderr);
            rejected++;
          } else assert.equal(result.status, 0, result.stderr);
          assert.deepEqual(snapshot(), before);
          if (trace) {
            const writes = fs
              .readFileSync(base + "/trace", "utf8")
              .split("\n")
              .filter((line) => !line.includes('"/dev/tty"'))
              .filter((line) =>
                /O_WRONLY|O_RDWR|O_CREAT|O_TRUNC|\b(mkdir|unlink|rename|symlink|link|chmod|truncate|utimensat)\w*\(/.test(
                  line,
                ),
              );
            assert.deepEqual(writes, []);
          }
        }
        probe(mounts);
        for (const i of [0, 1, 2]) {
          const line = mounts[i];
          for (const invalid of [
            line.replace(source, "wrong:/unrelated"),
            line.replace("fuse.glusterfs", "ext4"),
            line.replace("/glusterfs-packaging/", "/other/"),
            "",
            line + "\n" + line,
          ])
            probe(mounts.with(i, invalid), "Gluster mount identity");
        }
        probe(
          mounts.map((line) => line.replace(source, "wrong:/unrelated")),
          "Gluster mount identity",
        );
        for (const [p, v] of Object.entries(markers)) {
          write(p, v + "\n");
          probe(mounts, "Invalid package marker");
          write(p, v);
        }
        for (const dir of ["/lane", "/input", "/exchange"]) {
          if (process.getuid() === 0) continue;
          fs.chmodSync(base + dir, 0o100);
          try {
            probe(mounts, "EACCES");
          } finally {
            fs.chmodSync(base + dir, 0o700);
          }
        }
        const late =
          script + '\nexport GLUSTER_EXPECTED_SOURCE=wrong:/volume\nbash -ec "verify_storage"';
        probe(mounts, "Gluster mount identity", late);
        console.log(id, attempt, "passed");
      }
    }
  console.log("UID", process.getuid(), "invalid cases", rejected, "strace", trace);
} finally {
  fs.rmSync(base, { recursive: true, force: true });
}
