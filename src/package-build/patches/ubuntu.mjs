import path from "node:path";

export default async function adjustUbuntuPackages({ sourceDir, has, read, write }) {
  const control = path.join(sourceDir, "debian/control");
  const controlText = await read(control, "utf8");
  await write(control, controlText.replaceAll("libaio1", "libaio1t64"));
  const shlibsLocal = path.join(sourceDir, "debian/shlibs.local");
  const shlibsText = (await has(shlibsLocal)) ? await read(shlibsLocal, "utf8") : "";
  const override = "libaio 1 libaio1t64 (>= 0.3.93)";
  if (!shlibsText.split("\n").some((line) => line.trim() === override))
    await write(
      shlibsLocal,
      `${shlibsText}${shlibsText.endsWith("\n") || !shlibsText ? "" : "\n"}${override}\n`,
    );
}
