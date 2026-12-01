import path from "node:path";

export default async function exportSigningKey({
  key,
  environment,
  execute,
  createDirectory,
  write,
  root,
}) {
  const signingEnv = { ...environment };
  delete signingEnv.GPG_TTY;
  const keyDirectory = path.join(root, "artifacts/keys");
  await createDirectory(keyDirectory, { recursive: true });
  const exported = (
    await execute("gpg", ["--armor", "--export", key], {
      capture: true,
      env: signingEnv,
    })
  ).stdout;
  await write(path.join(keyDirectory, "RPM-GPG-KEY-ELIWARE-GLUSTER"), exported);
}
