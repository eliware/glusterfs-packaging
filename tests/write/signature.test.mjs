import { expect, jest, test } from "@jest/globals";
import signFile from "../../src/write/signature.mjs";

test("signs without modifying the caller environment", async () => {
  const environment = { GPG_TTY: "tty", KEEP: "value" };
  const executeInteractive = jest.fn();
  await signFile({
    file: "/file",
    key: "key",
    passphrase: "/pass",
    environment,
    executeInteractive,
  });
  expect(executeInteractive).toHaveBeenCalledWith(
    "gpg",
    expect.arrayContaining(["--passphrase-file", "/pass", "/file.asc"]),
    { env: { KEEP: "value" } },
  );
  expect(environment.GPG_TTY).toBe("tty");
});
