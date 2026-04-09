import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";

const DEFAULT_LIMIT = 20;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MOCK_DATA_PATH = path.join(__dirname, "..", "data", "mock-search.json");

let mockDataCache = null;

async function loadMockSearchPayload() {
  if (mockDataCache) return mockDataCache;
  const raw = await readFile(MOCK_DATA_PATH, "utf8");
  mockDataCache = JSON.parse(raw);
  return mockDataCache;
}

const TOKEN_SKEW_MS = 60_000;

let tokenCache = null;

function clearTokenCache() {
  tokenCache = null;
}

async function accessToken() {
  const now = Date.now();
  if (tokenCache && tokenCache.until > now + TOKEN_SKEW_MS) {
    return tokenCache.token;
  }

  const basic = Buffer.from(
    `${config.clientId}:${config.clientSecret}`,
    "utf8"
  ).toString("base64");

  const res = await fetch(`${config.api}/identity/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      scope: config.oauthScope,
    }).toString(),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    clearTokenCache();
    const err = new Error(
      data.error_description || data.error || res.statusText || "Token request failed"
    );
    err.status = res.status;
    err.code = "OAUTH_FAILED";
    throw err;
  }

  const sec = Number(data.expires_in) || 7200;
  tokenCache = { token: data.access_token, until: now + sec * 1000 };
  return tokenCache.token;
}

async function browseGet(pathAndQuery) {
  const url = `${config.api}${pathAndQuery}`;
  const hdrs = (token) => ({
    Authorization: `Bearer ${token}`,
    "X-EBAY-C-MARKETPLACE-ID": config.marketplaceId,
  });

  let token = await accessToken();
  let res = await fetch(url, { headers: hdrs(token) });
  let data = await res.json().catch(() => ({}));

  if (res.status === 401) {
    clearTokenCache();
    token = await accessToken();
    res = await fetch(url, { headers: hdrs(token) });
    data = await res.json().catch(() => ({}));
  }

  if (!res.ok) {
    const err = new Error(
      data.message || data.errorMessage || `eBay Browse API error (${res.status})`
    );
    err.status = res.status;
    err.code = "EBAY_API_ERROR";
    throw err;
  }

  return data;
}

function listingUrl(item) {
  if (item.itemWebUrl) return item.itemWebUrl;
  let id = item.legacyItemId;
  if (!id && typeof item.itemId === "string") {
    const parts = item.itemId.split("|");
    if (parts.length >= 2 && /^\d+$/.test(parts[1])) id = parts[1];
  }
  return id ? `https://www.ebay.com/itm/${id}` : null;
}

export async function searchItems(keyword, opts = {}) {
  const limit = Math.min(Math.max(Number(opts.limit) || DEFAULT_LIMIT, 1), 50);
  const offset = Math.max(Number(opts.offset) || 0, 0);

  if (config.mockEbay) {
    const payload = await loadMockSearchPayload();
    const all = Array.isArray(payload.items) ? payload.items : [];
    const slice = all.slice(offset, offset + limit);
    return {
      queryMeta: {
        totalHint: all.length,
        limit,
        offset,
        hasMore: offset + slice.length < all.length,
      },
      autoCorrectedQuery: payload.autoCorrectedQuery ?? null,
      items: slice,
    };
  }

  const qs = new URLSearchParams({
    q: keyword,
    limit: String(limit),
    offset: String(offset),
  });

  const raw = await browseGet(`/buy/browse/v1/item_summary/search?${qs}`);
  const summaries = Array.isArray(raw.itemSummaries) ? raw.itemSummaries : [];

  return {
    queryMeta: {
      totalHint: typeof raw.total === "number" ? raw.total : null,
      limit,
      offset,
      hasMore: Boolean(raw.next),
    },
    autoCorrectedQuery: raw.autoCorrections?.q ?? null,
    items: summaries.map((item) => {
      const p = item.price;
      return {
        id: item.itemId ?? null,
        title: item.title ?? "",
        price:
          p?.value != null
            ? { value: String(p.value), currency: p.currency ?? "USD" }
            : null,
        condition: item.condition ?? null,
        conditionId: item.conditionId ?? null,
        imageUrl: item.image?.imageUrl ?? item.thumbnailImages?.[0]?.imageUrl ?? null,
        listingUrl: listingUrl(item),
      };
    }),
  };
}
