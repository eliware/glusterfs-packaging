import { expect, jest, test } from "@jest/globals";
import signProvenance from "../../../src/write/provenance/sign.mjs";

const setup = (settings = {}) => {
  const readEnv = jest.fn((name, fallback = "") => settings[name] ?? fallback);
  const executeInteractive = jest.fn(async () => {});
  const warn = jest.fn();
  return {
    input: {
      readEnv,
      environment: { GPG_TTY: "terminal", KEEP: "value" },
      executeInteractive,
      provenanceFile: "/out/provenance.json",
      warn,
    },
    executeInteractive,
    warn,
  };
};

test("rejects unsigned output by default and accepts explicit unsigned policy", async () => {
  const rejected = setup();
  await expect(signProvenance(rejected.input)).rejects.toThrow("set PROVENANCE_SIGNING_KEY");
  const allowed = setup({ PROVENANCE_ALLOW_UNSIGNED: "1" });
  await signProvenance(allowed.input);
  expect(allowed.warn).toHaveBeenCalledWith("Writing explicitly unsigned provenance");
  expect(allowed.executeInteractive).not.toHaveBeenCalled();
});

test("signs provenance with the selected key and passphrase", async () => {
  const input = setup({
    PROVENANCE_SIGNING_KEY: "release-key",
    PROVENANCE_PASSPHRASE_FILE: "/key/pass",
  });
  await signProvenance(input.input);
  expect(input.executeInteractive).toHaveBeenCalledWith(
    "gpg",
    expect.arrayContaining(["--local-user", "release-key", "--passphrase-file", "/key/pass"]),
    { env: { KEEP: "value" } },
  );
});

test("uses the APT key fallback without passphrase arguments", async () => {
  const input = setup({ APT_SIGNING_KEY: "apt-key" });
  await signProvenance(input.input);
  expect(input.executeInteractive.mock.calls[0][1]).toContain("apt-key");
  expect(input.executeInteractive.mock.calls[0][1]).not.toContain("--passphrase-file");
});
