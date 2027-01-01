import { expect, jest, test, afterEach } from "@jest/globals";
import { hash } from "node:crypto";

const files = new Map();
const writeFileSync = jest.fn();
const execFileSync = jest.fn((command, args) => {
  const id = args.at(-1).split("/").at(-1).slice(0, -4);
  return id + " " + id.split("-1.")[0];
});
jest.unstable_mockModule("node:fs", () => ({
  lstatSync: (file) => ({ isFile: () => true, nlink: 1, size: files.get(file).length }),
  readFileSync: (file) => files.get(file),
  writeFileSync,
}));
jest.unstable_mockModule("node:child_process", () => ({ execFileSync }));
const { default: smokeTest } = await import("../src/smoke-test.mjs");

afterEach(() => {
  files.clear();
  jest.clearAllMocks();
  jest.useRealTimers();
});
function fixture() {
  const outputs = [
    "glusterfs",
    "glusterfs-server",
    "glusterfs-cli",
    "glusterfs-fuse",
    "glusterfs-selinux",
    "source",
  ]
    .map((name) => name + "-1." + (name === "source" ? "src" : "x86_64") + ".rpm")
    .concat("SHA256SUMS")
    .map((path) => {
      files.set("/candidate/" + path, Buffer.from("rpm"));
      return { path, size: 3, sha256: hash("sha256", "rpm") };
    });
  const common = { lane: "epel10-stable", request_id: "123", attempt: 1 };
  files.set("/candidate/bundle.json", JSON.stringify({ ...common, schema: 1, files: outputs }));
  files.set(
    "/candidate/build-proof.json",
    JSON.stringify({
      ...common,
      provider: "conductor",
      inputs: { job: { run_id: "234" } },
      source_commit: "a".repeat(40),
      outputs,
    }),
  );
  return {
    PACKAGE_DIR: "/candidate",
    PACKAGE_FORMAT: "rpm",
    SMOKE_RESULT: "/result",
    CONDUCTOR_RUN_ID: "234",
    CONDUCTOR_SMOKE_STAGE: "smoke-test",
    CONDUCTOR_SMOKE_REQUEST_ID: "123",
    CONDUCTOR_SMOKE_ATTEMPT: "1",
    CONDUCTOR_SMOKE_LANE: common.lane,
    CONDUCTOR_SMOKE_DISTRIBUTION: "epel10",
    CONDUCTOR_SOURCE_REVISION: "a".repeat(40),
    CONDUCTOR_SMOKE_CANDIDATE_DIGEST: "sha256:" + hash("sha256", JSON.stringify(outputs)),
  };
}

test("checks binary headers and emits one exclusive result for the same candidate", () => {
  jest.useFakeTimers({ now: 0 });
  const env = fixture();
  smokeTest(env);
  expect(execFileSync).toHaveBeenCalledTimes(6);
  expect(writeFileSync).toHaveBeenCalledWith("/result", expect.any(String), { flag: "wx" });
  expect(JSON.parse(writeFileSync.mock.calls[0][1])).toMatchObject({
    stage: "smoke-test",
    run_id: "234",
    lane: "epel10-stable",
    candidate_digest: env.CONDUCTOR_SMOKE_CANDIDATE_DIGEST,
    checks: { package_headers: { status: "passed" } },
    generated: "1970-01-01T00:00:00.000Z",
  });
});
test.each(["digest", "bytes", "header", "attempt"])(
  "rejects a mismatched %s without a result",
  (kind) => {
    const env = fixture();
    if (kind === "digest") env.CONDUCTOR_SMOKE_CANDIDATE_DIGEST = "wrong";
    if (kind === "bytes") files.set("/candidate/glusterfs-1.x86_64.rpm", Buffer.from("bad"));
    if (kind === "header") execFileSync.mockReturnValueOnce("other glusterfs");
    if (kind === "attempt") env.CONDUCTOR_SMOKE_ATTEMPT = "2";
    expect(() => smokeTest(env)).toThrow();
    expect(writeFileSync).not.toHaveBeenCalled();
  },
);
