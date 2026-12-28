import { expect, jest, test } from "@jest/globals";
import syncGitBranch from "../../src/commit-publish-repository/git-history.mjs";

const setup = ({ ahead = 1, behind = 0 } = {}) => {
  let localAhead = ahead;
  let remoteAhead = behind;
  let pushes = 0;
  const git = jest.fn(async (args) => {
    if (args[0] === "rev-list") return { stdout: `${localAhead} ${remoteAhead}\n` };
    if (args[0] === "merge") {
      localAhead = 0;
      remoteAhead = 0;
      return { stdout: "" };
    }
    if (args[0] === "push") {
      pushes += 1;
      if (pushes === 1 && git.pushError) throw git.pushError;
      localAhead = 0;
      remoteAhead = 0;
    }
    return { stdout: "" };
  });
  return {
    git,
    pushes: () => pushes,
    state: () => ({ localAhead, remoteAhead }),
    setState: (local, remote) => {
      localAhead = local;
      remoteAhead = remote;
    },
  };
};
const input = (values) => ({ git: values.git, remote: "origin", branch: "main" });

test("pushes only a local fast-forward and verifies the remote history", async () => {
  const values = setup();
  await syncGitBranch(input(values));
  expect(values.pushes()).toBe(1);
  expect(values.state()).toEqual({ localAhead: 0, remoteAhead: 0 });
});

test("accepts matching history and checks dirty history without pushing", async () => {
  const matching = setup({ ahead: 0, behind: 0 });
  await syncGitBranch(input(matching));
  const pending = setup();
  await syncGitBranch({ ...input(pending), dirty: true, push: false });
  expect(matching.pushes()).toBe(0);
  expect(pending.pushes()).toBe(0);
});

test("recognizes a push that completed before its connection failed", async () => {
  const values = setup();
  values.git.pushError = new Error("connection ended after push");
  const original = values.git.getMockImplementation();
  values.git.mockImplementation(async (args, options) => {
    if (args[0] === "push") {
      values.git.pushError = undefined;
      await original(args, options);
      throw new Error("connection ended after push");
    }
    return original(args, options);
  });
  await syncGitBranch(input(values));
  expect(values.pushes()).toBe(1);
});

test("advances when an interrupted push left the local commit on the remote", async () => {
  const values = setup();
  const original = values.git.getMockImplementation();
  values.git.mockImplementation(async (args, options) => {
    if (args[0] === "push") {
      values.setState(0, 1);
      throw new Error("connection ended after remote update");
    }
    return original(args, options);
  });
  await syncGitBranch(input(values));
  expect(values.git).toHaveBeenCalledWith(["merge", "--ff-only", "FETCH_HEAD"]);
});

test("retries a push once after history proves that the remote did not change", async () => {
  const values = setup();
  values.git.pushError = new Error("connection ended before push");
  await syncGitBranch(input(values));
  expect(values.pushes()).toBe(2);
  expect(values.state()).toEqual({ localAhead: 0, remoteAhead: 0 });
});

test("fast-forwards a clean local branch when the remote already contains its commit", async () => {
  const values = setup({ ahead: 0, behind: 2 });
  await syncGitBranch(input(values));
  expect(values.git).toHaveBeenCalledWith(["merge", "--ff-only", "FETCH_HEAD"]);
  expect(values.pushes()).toBe(0);
});

test("accepts a remote update after the push and verifies the fast-forward", async () => {
  const values = setup();
  const original = values.git.getMockImplementation();
  values.git.mockImplementation(async (args, options) => {
    if (args[0] === "push") {
      await original(args, options);
      values.setState(0, 1);
      return { stdout: "" };
    }
    return original(args, options);
  });
  await syncGitBranch(input(values));
  expect(values.git).toHaveBeenCalledWith(["merge", "--ff-only", "FETCH_HEAD"]);
  expect(values.state()).toEqual({ localAhead: 0, remoteAhead: 0 });
});

test("rejects a fast-forward that does not update local history", async () => {
  const values = setup({ ahead: 0, behind: 1 });
  values.git.mockImplementation(async (args) =>
    args[0] === "rev-list" ? { stdout: "0 1\n" } : { stdout: "" },
  );
  await expect(syncGitBranch(input(values))).rejects.toThrow("fast-forward did not verify");
});

test("stops before publication when pending changes have stale or divergent history", async () => {
  const stale = setup({ ahead: 0, behind: 1 });
  await expect(syncGitBranch({ ...input(stale), dirty: true, push: false })).rejects.toThrow(
    "advanced while repository changes are pending",
  );
  const divergent = setup({ ahead: 1, behind: 1 });
  await expect(syncGitBranch(input(divergent))).rejects.toThrow("histories diverged");
  expect(stale.pushes()).toBe(0);
  expect(divergent.pushes()).toBe(0);
});

test("stops when history output is not verifiable and when a push remains uncertain", async () => {
  const malformed = setup();
  malformed.git.mockImplementation(async () => ({ stdout: "unknown" }));
  await expect(syncGitBranch(input(malformed))).rejects.toThrow("comparison failed");
  malformed.git.mockImplementation(async (_args) => ({ stdout: undefined }));
  await expect(syncGitBranch(input(malformed))).rejects.toThrow("comparison failed");
  const failed = setup();
  failed.git.pushError = new Error("push denied");
  const original = failed.git.getMockImplementation();
  failed.git.mockImplementation(async (args, options) => {
    if (args[0] === "push") throw failed.git.pushError;
    return original(args, options);
  });
  await expect(syncGitBranch(input(failed))).rejects.toThrow("remains uncertain");
  expect(failed.pushes()).toBe(0);
});

test("stops when successful pushes leave the remote history unchanged", async () => {
  const values = setup();
  const original = values.git.getMockImplementation();
  values.git.mockImplementation(async (args, options) =>
    args[0] === "push" ? { stdout: "" } : original(args, options),
  );
  await expect(syncGitBranch(input(values))).rejects.toThrow("remains uncertain");
  expect(values.pushes()).toBe(0);
});
