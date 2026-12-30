import { expect, test } from "@jest/globals";
import { args } from "../../../../test-fixtures/package-job.mjs";
import manifest from "../../../../src/conductor/package/jobs/manifest.mjs";
test("mounts a single lane and fresh attempt on tmpfs for all six lanes", () => {
  for (const distribution of ["debian", "epel10", "ubuntu"])
    for (const channel of ["stable", "rolling"]) {
      const id = distribution + "-" + channel;
      const job = manifest({
        ...args,
        lane: { id, distribution },
        fields: { ...args.fields, channel },
      });
      const spec = job.spec.template.spec;
      expect(job.spec.backoffLimit).toBe(0);
      expect(spec.automountServiceAccountToken).toBe(false);
      expect(spec.volumes.at(-1).emptyDir).toEqual({ medium: "Memory", sizeLimit: "2Gi" });
      const [builder] = spec.containers;
      expect(builder.volumeMounts[0].subPath).toBe(id);
      expect(builder.volumeMounts[2].subPath).toBe("workspaces/456/package-123-1/output");
      expect(builder.command[2]).toContain("fuse[.]glusterfs");
      expect(builder.command[2]).toContain("sha256sum --check");
    }
  for (const lane of [{ id: "../private" }, { id: "ubuntu-stable", distribution: "debian" }])
    expect(() => manifest({ ...args, lane })).toThrow();
});
