import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { verifyTestDatabase } from "./test-env.mjs";

const expectedBranch = "br-still-poetry-b471dgdx";
const expectedEndpoint = "ep-sparkling-lab-b4kyicwm";

/** Fail before Neon CLI starts if local API or Auth could touch production. */
export async function verifyLocalEnvironment() {
  const local = parseEnv(readFileSync(".env.local", "utf8"));
  const target = new URL(local.DATABASE_URL || "invalid:");
  if (local.NEON_BRANCH !== expectedBranch || target.pathname !== "/faithlink_test" ||
      !target.hostname.startsWith(expectedEndpoint + "-pooler.")) {
    throw new Error("Local backend must use the verified development branch and faithlink_test database");
  }
  if (!local.NEON_AUTH_BASE_URL || !local.NEON_AUTH_JWKS_URL) {
    throw new Error("Development Neon Auth is not configured; production Auth must not be used locally");
  }
  const auth = new URL(local.NEON_AUTH_BASE_URL);
  const jwks = new URL(local.NEON_AUTH_JWKS_URL);
  if (auth.protocol !== "https:" || !auth.hostname.startsWith(expectedEndpoint + ".") ||
      !auth.hostname.includes(".neonauth.") || jwks.origin !== auth.origin) {
    throw new Error("Local authentication does not match the development branch");
  }
  const test = await verifyTestDatabase();
  if (local.DATABASE_URL !== test.DATABASE_URL || local.DATABASE_URL_UNPOOLED !== test.DATABASE_URL_UNPOOLED) {
    throw new Error("Local backend database URLs do not match the verified test target");
  }
  return local;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  verifyLocalEnvironment().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
