import { config } from "./config.js";

/** @type {{ accessToken: string; expiresAtMs: number } | null} */
let cache = null;

const TOKEN_SKEW_MS = 60_000;

/**
 * Returns a valid application access token, refreshing when near expiry.
 */
export async function getApplicationAccessToken() {
  const now = Date.now();
  if (cache && cache.expiresAtMs > now + TOKEN_SKEW_MS) {
    return cache.accessToken;
  }

  const basic = Buffer.from(
    `${config.clientId}:${config.clientSecret}`,
    "utf8"
  ).toString("base64");

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    scope: config.oauthScope,
  });

  const tokenUrl = `${config.api}/identity/v1/oauth2/token`;
  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    cache = null;
    const msg =
      data.error_description || data.error || res.statusText || "Token request failed";
    const err = new Error(msg);
    err.status = res.status;
    err.code = "OAUTH_FAILED";
    throw err;
  }

  const expiresInSec = Number(data.expires_in) || 7200;
  cache = {
    accessToken: data.access_token,
    expiresAtMs: now + expiresInSec * 1000,
  };

  return cache.accessToken;
}

/** Clears cached token (e.g. after a 401 from Browse API). */
export function invalidateTokenCache() {
  cache = null;
}
