import { test, expect } from "@jest/globals";
import guard from "../../../../src/conductor/package/jobs/guard.mjs";
import manifest from "../../../../src/conductor/package/jobs/manifest.mjs";
import { args } from "../../../../test-fixtures/package-job.mjs";
import { row, source, fixture } from "../../../../test-fixtures/gluster.mjs";
const { verify } = guard();
test.each(["epel10", "debian", "ubuntu"])(
  "verifies both %s lanes before writes",
  (distribution) => {
    for (const channel of ["stable", "rolling"]) {
      const id = distribution + "-" + channel;
      const identity = "a".repeat(64);
      const attempt = channel === "stable" ? 1 : 2;
      const job = manifest({
        ...args,
        attempt,
        identity,
        lane: { id, distribution },
        fields: { ...args.fields, channel },
      });
      const builder = job.spec.template.spec.containers[0];
      const env = Object.fromEntries(
        builder.env.filter((e) => e.value).map((e) => [e.name, e.value]),
      );
      Object.assign(env, { JOB_UID: "job", POD_UID: "pod" });
      const root = "exchange/workspaces/456/package-123-" + attempt + "/";
      const rows = [
        row("/lane", "builds/" + id),
        row("/input", root + "input"),
        row("/exchange", root + "output"),
      ];
      const data = { "/lane/.lane": id, "/input/writer": "job:pod", "/exchange/request": identity };
      const files = {
        ...fixture().files,
        readFileSync: (p) =>
          p === "/proc/self/mountinfo" ? rows.join("\n") : Buffer.from(data[p]),
        lstatSync: (p) => ({ size: data[p].length, nlink: 1, isFile: () => true }),
      };
      expect(() => verify(files, env, true)).not.toThrow();
      expect(() => verify(files, env)).not.toThrow();
      for (const value of ["0", "01", "1.2", "9007199254740992"])
        expect(() => verify(files, { ...env, ATTEMPT: value })).toThrow(
          "Invalid package Job identity",
        );
      for (const key of [
        "LANE",
        "ATTEMPT",
        "REQUEST_ID",
        "GLUSTER_RUN_ID",
        "POD_UID",
        "JOB_UID",
        "IDENTITY",
      ])
        expect(() => verify(files, { ...env, [key]: "" })).toThrow("Invalid package Job identity");
      for (const i of [0, 1, 2]) {
        const valid = rows[i];
        for (const invalid of [
          "",
          valid.replace(source, "wrong:/other"),
          valid.replace("/glusterfs-packaging/", "/else/"),
          valid.replace("fuse.glusterfs", "ext4"),
          valid + "\n" + valid,
        ]) {
          rows[i] = invalid;
          expect(() => verify(files, env)).toThrow("Gluster mount");
        }
        rows[i] = valid;
      }
      for (const key of Object.keys(data)) {
        const valid = data[key];
        for (const invalid of [valid + "\n", "x".repeat(valid.length)]) {
          data[key] = invalid;
          expect(() => verify(files, env)).toThrow("Invalid package marker");
        }
        data[key] = valid;
      }
    }
  },
);
