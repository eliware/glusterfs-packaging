import { test, expect } from "@jest/globals";
import fixtures from "../../../test-fixtures/systemd.mjs";
import adjust from "../../../src/package-build/patches/adjust.mjs";

const series = "/source/debian/patches/series";
const service = "/source/debian/patches/02-systemd-service.diff";
const environment = "/source/debian/patches/03-systemd-environment-file.diff";
const setup = (revision, target) => {
  const files = {
    ...fixtures[revision],
    ...fixtures.deb,
    "/source/debian/control": "Depends: libaio1",
    [series]: "02-systemd-service.diff\n03-systemd-environment-file.diff",
  };
  return {
    files,
    apply: () =>
      adjust({
        sourceDir: "/source",
        target,
        has: async (file) => file in files,
        read: async (file) => files[file],
        write: async (file, value) => {
          files[file] = value;
        },
      }),
  };
};
for (const target of ["debian", "ubuntu"]) {
  test(target + " keeps the stable patches", async () => {
    const { files, apply } = setup("stable", target);
    await apply();
    expect(files).toMatchObject(fixtures.deb);
  });
  test(target + " retains the rolling event daemon limit and the environment file", async () => {
    const { files, apply } = setup("rolling", target);
    await apply();
    expect(files[service]).toContain("+LimitNOFILE=65536");
    expect(files[service]).not.toContain("+PIDFile");
    expect(files[environment]).toContain("/etc/default/glusterd");
    expect(files[environment]).toContain("/run/glusterd.pid");
    expect(files[environment]).not.toContain("@localstatedir@");
  });
}
for (const file of [service, environment, "/source/extras/systemd/glusterd.service.in"]) {
  test("rejects unknown changes to " + file, async () => {
    const { files, apply } = setup("rolling", "ubuntu");
    files[file] += "change";
    await expect(apply()).rejects.toThrow("Unexpected");
  });
}
