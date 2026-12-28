import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

export type Database = ReturnType<typeof connect>["database"];
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export function connect(databaseUrl: string, requestTimeoutMs: number) {
  // The wait for a connection and the transaction each get half of the request's time.
  const limitMs = Math.ceil(requestTimeoutMs / 2);
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: limitMs,
    // PostgreSQL 17 and later. It rolls back and answers 25P04, which isDatabaseUnavailable knows.
    options: `-c transaction_timeout=${limitMs}`,
  });
  // Without both listeners, losing a connection ends the process: one covers idle connections,
  // the other a connection between two queries of a transaction, whose next query then fails.
  pool.on("error", (error) => console.error("Idle database connection lost", error));
  pool.on("connect", (client) => client.on("error", () => {}));
  return { database: drizzle({ client: pool }), pool };
}
