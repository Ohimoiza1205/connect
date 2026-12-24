// Stands in for Google in e2e/google.spec.ts, loaded into the app under test with NODE_OPTIONS.
// The "code" that comes back from Google is, here, the person themselves as base64url JSON.
const real = globalThis.fetch;
const part = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith("https://oauth2.googleapis.com/token")) return real(input, init);
  const code = new URLSearchParams(String(init?.body ?? "")).get("code");
  const person = JSON.parse(Buffer.from(code, "base64url").toString());
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: "https://accounts.google.com", iat: now, exp: now + 3600, ...person };
  return Response.json({
    access_token: "secret-access",
    refresh_token: "secret-refresh",
    expires_in: 3600,
    token_type: "Bearer",
    scope: "openid email profile",
    id_token: `${part({ alg: "RS256", kid: "x" })}.${part(claims)}.x`,
  });
};
