// Drizzle wraps the driver's error, so every check looks at the error and its causes.
function* causes(error: unknown) {
  for (let current = error; current instanceof Error; current = current.cause) yield current;
}

export function isPostgresError(error: unknown, code: string): boolean {
  return causes(error).some((cause) => "code" in cause && cause.code === code);
}

// pg reports a lost or timed-out connection by message only.
const unavailableMessages = [
  "Connection terminated",
  "Client has encountered a connection error",
  "timeout exceeded when trying to connect",
];
const unavailableCodes = [
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "25P04", // transaction_timeout
  "53300", // too many connections
  "57P01", // the server is shutting down, or an administrator ended the connection
  "57P03", // the server is starting up
];

// True when PostgreSQL can't be reached or didn't answer in time, as opposed to a bug.
export function isDatabaseUnavailable(error: unknown): boolean {
  return causes(error).some(
    (cause) =>
      unavailableMessages.some((message) => cause.message.startsWith(message)) ||
      ("code" in cause && unavailableCodes.includes(String(cause.code))),
  );
}
