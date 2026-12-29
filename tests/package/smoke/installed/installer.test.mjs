import { expect, jest, test } from "@jest/globals";
import install from "../../../../src/package/smoke/installed/installer.mjs";

function setup(format) {
  const rpm = format === "rpm";
  const names = rpm
    ? ["glusterfs", "glusterfs-cli", "glusterfs-fuse", "glusterfs-server", "glusterfs-selinux"]
    : ["glusterfs-server", "glusterfs-client", "glusterfs-cli"];
  const files = names.map((name) => ({
    name: rpm ? name + "-1.x86_64.rpm" : "pool/main/g/glusterfs/" + name + "_1.deb",
  }));
  files.push({ name: "index" });
  return {
    files,
    format,
    packageDir: "/candidate",
    run: async (_, args) => ({ stdout: args.at(-1).split("/").at(-1).split("-1.")[0] + ".x86_64" }),
    runInteractive: jest.fn(),
  };
}
test("uses the nested DEB pool without package downloads", async () => {
  const input = setup("deb");
  input.run = async (_, args) => ({ stdout: args[1].split("/").at(-1).split("_")[0] });
  const paths = await install(input);
  expect(paths).toContain("/candidate/pool/main/g/glusterfs/glusterfs-server_1.deb");
  expect(input.runInteractive).toHaveBeenCalledWith("dpkg", ["--install", ...paths]);
});
test("limits DNF to local binaries", async () => {
  const input = setup("rpm");
  input.files.push({ name: "glusterfs-1.src.rpm" }, { name: "glusterfs-events-1.x86_64.rpm" });
  const paths = await install(input);
  expect(paths).toHaveLength(5);
  expect(input.runInteractive).toHaveBeenCalledWith(
    "dnf",
    expect.arrayContaining(["--disablerepo=*", ...paths]),
  );
});
test("rejects unsafe, unrelated, duplicate and incomplete sets", async () => {
  for (const name of ["../x.rpm", "unknown-1.x86_64.rpm", "glusterfs-1.x86_64.rpm"]) {
    const input = setup("rpm");
    input.files.push({ name });
    await expect(install(input)).rejects.toThrow();
    expect(input.runInteractive).not.toHaveBeenCalled();
  }
  await expect(install({ ...setup("rpm"), files: [] })).rejects.toThrow("Missing");
  const failure = jest.fn().mockRejectedValue(new Error("missing dependency"));
  await expect(install({ ...setup("rpm"), runInteractive: failure })).rejects.toThrow(
    "missing dependency",
  );
  expect(failure).toHaveBeenCalledTimes(1);
});

test("rejects a foreign RPM architecture", async () => {
  await expect(
    install({ ...setup("rpm"), run: async () => ({ stdout: "glusterfs.aarch64" }) }),
  ).rejects.toThrow("architecture");
});
