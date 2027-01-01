import { createSnowflakeGenerator } from "@eliware/common";
export default function identifiers(roles = { createReservationId: 3, createRequestId: 2 }) {
  const workerId = Number(process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID || 0);
  return Object.fromEntries(
    Object.entries(roles).map(([role, processId]) => [
      role,
      createSnowflakeGenerator({ workerId, processId }),
    ]),
  );
}
