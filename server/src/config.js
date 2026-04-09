import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Monorepo: cwd may be repo root while .env lives in server/ (or only at repo root).
dotenv.config({ path: path.join(__dirname, "..", "..", ".env") });
dotenv.config({ path: path.join(__dirname, "..", ".env") });

function envFlag(name) {
  const v = process.env[name]?.trim().toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}

const sandbox = process.env.EBAY_API_ENV === "sandbox";

export const config = {
  mockEbay: envFlag("EBAY_MOCK"),
  clientId: process.env.EBAY_CLIENT_ID,
  clientSecret: process.env.EBAY_CLIENT_SECRET,
  port: Number(process.env.PORT) || 3001,
  marketplaceId: process.env.EBAY_MARKETPLACE_ID || "EBAY_US",
  api: sandbox ? "https://api.sandbox.ebay.com" : "https://api.ebay.com",
  oauthScope: sandbox
    ? "https://api.sandbox.ebay.com/oauth/api_scope"
    : "https://api.ebay.com/oauth/api_scope",
};

export function assertConfig() {
  if (config.mockEbay) return;
  if (!config.clientId || !config.clientSecret) {
    throw new Error(
      "Missing EBAY_CLIENT_ID or EBAY_CLIENT_SECRET. Copy .env.example to .env and fill in credentials (or set EBAY_MOCK=true for dummy data)."
    );
  }
}
