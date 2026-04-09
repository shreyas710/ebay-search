import "dotenv/config";

const sandbox = process.env.EBAY_API_ENV === "sandbox";

export const config = {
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
  if (!config.clientId || !config.clientSecret) {
    throw new Error(
      "Missing EBAY_CLIENT_ID or EBAY_CLIENT_SECRET. Copy .env.example to .env and fill in credentials."
    );
  }
}
