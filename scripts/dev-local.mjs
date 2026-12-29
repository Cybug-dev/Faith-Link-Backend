import { createServer } from "node:http";
import { Readable } from "node:stream";
import { verifyLocalEnvironment } from "./verify-local-env.mjs";

const port = 8787;

/** Start the existing Hono app only after the local branch and database are verified. */
async function main() {
  const local = await verifyLocalEnvironment();
  for (const key of ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "NEON_BRANCH", "NEON_AUTH_BASE_URL", "NEON_AUTH_JWKS_URL"]) {
    process.env[key] = local[key];
  }
  process.env.NODE_ENV = "development";
  // Vite falls back to another port when a local app already uses 5173.
  process.env.CORS_ALLOWED_ORIGINS = Array.from({ length: 27 }, (_, index) => 5173 + index)
    .flatMap((vitePort) => [`http://localhost:${vitePort}`, `http://127.0.0.1:${vitePort}`])
    .join(",");
  process.env.RESEND_API_KEY = "";
  process.env.RESEND_FROM = "";

  const { default: app } = await import("../src/index.ts");
  const server = createServer(async (incoming, outgoing) => {
    try {
      const headers = new Headers();
      for (let index = 0; index < incoming.rawHeaders.length; index += 2) {
        headers.append(incoming.rawHeaders[index], incoming.rawHeaders[index + 1]);
      }
      const method = incoming.method ?? "GET";
      const request = new Request(new URL(incoming.url ?? "/", `http://localhost:${port}`), {
        method,
        headers,
        ...(method === "GET" || method === "HEAD" ? {} : { body: Readable.toWeb(incoming), duplex: "half" }),
      });
      const response = await app.fetch(request);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
      else outgoing.end();
    } catch {
      if (!outgoing.headersSent) outgoing.writeHead(500);
      outgoing.end("Internal Server Error");
      console.error("Local API request failed");
    }
  });
  server.listen(port, "127.0.0.1", () => console.log(`FaithLink local API ready at http://localhost:${port}`));
}

main().catch((error) => {
  console.error(`Local API startup stopped: ${error.message}`);
  process.exitCode = 1;
});
