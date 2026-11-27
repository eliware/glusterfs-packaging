import aliasImageName from "./alias-name.mjs";
async function publishOne(config, image) {
  await config.loggedInteractive("node", [config.publishScript, image], {
    env: { ...process.env, CONTAINER_RUNTIME: config.runtime },
  });
}
export default async function publishLocalImage(config) {
  for (const alias of config.aliases)
    await config.loggedRun(config.runtime, [
      "tag",
      config.image,
      aliasImageName(config.image, alias),
    ]);
  if (!config.publishImage) return;
  await publishOne(config, config.image);
  for (const alias of config.aliases) await publishOne(config, aliasImageName(config.image, alias));
}
