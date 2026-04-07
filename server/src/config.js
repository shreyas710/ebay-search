import "dotenv/config";

const env = process.env.EBAY_API_ENV === "sandbox" ? "sandbox" : "production";

const hosts = {
  production: {
    api: "https://api.ebay.com",
    oauthScope: "https://api.ebay.com/oauth/api_scope",
  },
  sandbox: {
    api: "https://api.sandbox.ebay.com",
    oauthScope: "https://api.sandbox.ebay.com/oauth/api_scope",
  },
};

export const config = {
  env,
  clientId: process.env.EBAY_CLIENT_ID,
  clientSecret: process.env.EBAY_CLIENT_SECRET,
  port: Number(process.env.PORT) || 3001,
  marketplaceId: process.env.EBAY_MARKETPLACE_ID || "EBAY_US",
  ...hosts[env],
};

export function assertConfig() {
  if (!config.clientId || !config.clientSecret) {
    throw new Error(
      "Missing EBAY_CLIENT_ID or EBAY_CLIENT_SECRET. Copy .env.example to .env and fill in credentials."
    );
  }
}
