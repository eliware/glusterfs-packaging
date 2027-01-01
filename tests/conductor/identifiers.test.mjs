import { test, expect, jest } from "@jest/globals";
const createSnowflakeGenerator = jest.fn((options) => () => options);
jest.unstable_mockModule("@eliware/common", () => ({ createSnowflakeGenerator }));
const { default: identifiers } = await import("../../src/conductor/identifiers.mjs");
test("uses the configured worker with distinct reservation and request roles", () => {
  const old = process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID;
  try {
    process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID = "4";
    const ids = identifiers();
    expect(ids.createReservationId()).toEqual({ workerId: 4, processId: 3 });
    expect(ids.createRequestId()).toEqual({ workerId: 4, processId: 2 });
    delete process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID;
    expect(identifiers().createRequestId().workerId).toBe(0);
  } finally {
    if (old === undefined) delete process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID;
    else process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID = old;
  }
});
