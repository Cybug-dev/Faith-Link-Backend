import { createServer, type Server } from "node:http";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

/** Local JWKS fixture exercises the production JWT verifier without touching Neon Auth users. */
export async function startTestAuth() {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "faithlink-test", alg: "RS256", use: "sig" };
  const server: Server = createServer((request, response) => {
    if (request.url !== "/jwks") {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ keys: [jwk] }));
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test JWKS server did not bind to a TCP port");
  const issuer = `http://127.0.0.1:${address.port}`;
  process.env.NEON_AUTH_BASE_URL = issuer;
  process.env.NEON_AUTH_JWKS_URL = `${issuer}/jwks`;
  return {
    token: (userId: string) => new SignJWT({ emailVerified: true, name: "Fixture User" })
      .setProtectedHeader({ alg: "RS256", kid: jwk.kid })
      .setSubject(userId).setIssuer(issuer).setIssuedAt().setExpirationTime("1h").sign(privateKey),
    close: () => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
  };
}
