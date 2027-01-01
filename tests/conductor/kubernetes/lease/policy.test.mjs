import { expect, test } from "@jest/globals";
import createKubernetesLeasePolicy from "../../../../src/conductor/kubernetes/lease/policy.mjs";

const { leaseSpec, isExpired, timestamp, assertTakeoverAllowed } = createKubernetesLeasePolicy();

test("builds Lease specs with prior acquisition and transition data", () => {
  expect(
    leaseSpec("pod-a", 90, "2026-12-25T00:00:00.123000Z", {
      acquireTime: "2026-12-24T00:00:00.000000Z",
      leaseTransitions: 3,
    }),
  ).toEqual({
    holderIdentity: "pod-a",
    leaseDurationSeconds: 90,
    acquireTime: "2026-12-24T00:00:00.000000Z",
    renewTime: "2026-12-25T00:00:00.123000Z",
    leaseTransitions: 3,
  });
  expect(leaseSpec("pod-a", 90, "now")).toMatchObject({ acquireTime: "now", leaseTransitions: 0 });
});

test("formats timestamps with six fractional digits", () => {
  expect(timestamp(Date.parse("2026-12-25T00:00:00.123Z"))).toBe("2026-12-25T00:00:00.123000Z");
  expect(timestamp(Date.parse("2026-12-25T00:00:00.000Z"))).toBe("2026-12-25T00:00:00.000000Z");
});

test("detects expired, active, and invalid Lease records", () => {
  const now = () => Date.parse("2026-12-25T00:00:00.000Z");
  expect(
    isExpired({ spec: { renewTime: "2026-12-24T23:58:30.000Z", leaseDurationSeconds: 90 } }, now),
  ).toBe(true);
  expect(
    isExpired({ spec: { renewTime: "2026-12-24T23:59:30.000Z", leaseDurationSeconds: 90 } }, now),
  ).toBe(false);
  expect(isExpired({ spec: { acquireTime: "bad", leaseDurationSeconds: 90 } }, now)).toBe(true);
  expect(isExpired({}, now)).toBe(true);
});

test("allows only expired Lease takeover", () => {
  const now = () => Date.parse("2026-12-25T00:00:00.000Z");
  expect(() =>
    assertTakeoverAllowed({
      lease: {
        spec: {
          holderIdentity: "pod-a",
          renewTime: "2026-12-24T23:59:50Z",
          leaseDurationSeconds: 90,
        },
      },
      identity: "pod-a",
      name: "lease",
      now,
    }),
  ).toThrow("held by another conductor");
  expect(() =>
    assertTakeoverAllowed({
      lease: {
        spec: {
          holderIdentity: "pod-b",
          renewTime: "2026-12-24T23:58:00Z",
          leaseDurationSeconds: 90,
        },
      },
      identity: "pod-a",
      name: "lease",
      now,
    }),
  ).not.toThrow();
  expect(() =>
    assertTakeoverAllowed({
      lease: {
        spec: {
          holderIdentity: "pod-b",
          renewTime: "2026-12-24T23:59:30Z",
          leaseDurationSeconds: 90,
        },
      },
      identity: "pod-a",
      name: "lease",
      now,
    }),
  ).toThrow("held by another conductor");
  expect(() =>
    assertTakeoverAllowed({
      lease: { spec: { holderIdentity: "pod-b" } },
      identity: "pod-a",
      name: "lease",
      now,
      serverNow: () => Number.NaN,
    }),
  ).toThrow("without API server time");
});
