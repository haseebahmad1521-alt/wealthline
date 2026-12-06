// App Store Connect API from the command line, so store work needs no browser.
// Needs a Team Key: ASC_KEY_ID, its .p8 (ASC_KEY_PATH), and the issuer id (ASC_ISSUER_ID or .secrets/asc-issuer.txt).
// Usage: node scripts/asc.mjs <get|post|delete> <path> [body.json]
//        node scripts/asc.mjs get "/v1/apps?filter[bundleId]=no.arctim.wealthline"
import { createSign } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";

// The issuer id may live in .env (saved there by the browser step).
try { process.loadEnvFile(); } catch {}
const keyPath = process.env.ASC_KEY_PATH ?? ".secrets/AuthKey.p8";
const keyId = process.env.ASC_KEY_ID ?? "KZBY2D7894";
const issuer =
  process.env.ASC_ISSUER_ID ??
  (existsSync(".secrets/asc-issuer.txt") ? readFileSync(".secrets/asc-issuer.txt", "utf8").trim() : "");
if (!issuer) throw new Error("No issuer id: set ASC_ISSUER_ID or .secrets/asc-issuer.txt");
if (!existsSync(keyPath)) throw new Error(`No API key at ${keyPath}`);

const b64 = (v) => Buffer.from(v).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const header = b64(JSON.stringify({ alg: "ES256", kid: keyId, typ: "JWT" }));
const claims = b64(JSON.stringify({ iss: issuer, iat: now, exp: now + 900, aud: "appstoreconnect-v1" }));
const signer = createSign("SHA256");
signer.update(`${header}.${claims}`);
const jwt = `${header}.${claims}.${signer.sign({ key: readFileSync(keyPath, "utf8"), dsaEncoding: "ieee-p1363" }).toString("base64url")}`;

const [method, path, bodyFile] = process.argv.slice(2);
if (!method || !path) throw new Error("usage: node scripts/asc.mjs <get|post|delete> <path> [body.json]");
const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
  method: method.toUpperCase(),
  headers: { Authorization: `Bearer ${jwt}`, "Content-Type": "application/json" },
  body: bodyFile ? readFileSync(bodyFile, "utf8") : undefined,
});
const text = await res.text();
console.log(res.status, res.statusText);
console.log(text.slice(0, 8000));
