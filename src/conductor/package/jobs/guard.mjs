import storage from "./storage.mjs";

function check(fs, validate, env, initial) {
  const { LANE, GLUSTER_RUN_ID, REQUEST_ID, ATTEMPT, JOB_UID, POD_UID, IDENTITY } = env;
  if (
    !/^(epel10|debian|ubuntu)-(stable|rolling)$/.test(LANE) ||
    !/^\d+$/.test(GLUSTER_RUN_ID) ||
    !/^\d+$/.test(REQUEST_ID) ||
    !/^[1-9][0-9]*$/.test(ATTEMPT) ||
    !Number.isSafeInteger(Number(ATTEMPT)) ||
    !/^[a-z0-9-]+$/.test(JOB_UID || "") ||
    !/^[a-z0-9-]+$/.test(POD_UID || "") ||
    !/^[a-f0-9]{64}$/.test(IDENTITY || "")
  )
    throw new Error("Invalid package Job identity");
  const root = "exchange/workspaces/" + GLUSTER_RUN_ID + "/package-" + REQUEST_ID + "-" + ATTEMPT;
  validate(fs, env.GLUSTER_EXPECTED_SOURCE, [
    ["/lane", "builds/" + LANE],
    ["/input", root + "/input"],
    ["/exchange", root + "/output"],
  ]);
  const marker = (file, value) => {
    const info = fs.lstatSync(file);
    if (
      !info.isFile() ||
      info.nlink !== 1 ||
      info.size !== value.length ||
      !fs.readFileSync(file).equals(Buffer.from(value))
    )
      throw new Error("Invalid package marker at " + file);
  };
  marker("/lane/.lane", LANE);
  marker("/exchange/request", IDENTITY);
  if (initial) return;
  marker("/input/writer", JOB_UID + ":" + POD_UID);
}

export default function guard() {
  const code = `import fs from "node:fs"; (${check})(fs, ${storage}, process.env, process.argv[1] === "initial")`;
  const script = `verify_storage() {
  /opt/nodejs/26/current/bin/node --input-type=module -e '${code.replaceAll("'", "'\\''")}' "$@"
}
export -f verify_storage
verify_storage initial
test "$(stat -f -c %T /workspace)" = tmpfs
until test -e /input/writer || test -L /input/writer; do sleep 1; done
verify_storage`;
  return { script, verify: (fs, env, initial) => check(fs, storage, env, initial) };
}
