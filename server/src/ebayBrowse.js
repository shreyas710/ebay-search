import { config } from "./config.js";
import { getApplicationAccessToken, invalidateTokenCache } from "./ebayAuth.js";

const DEFAULT_LIMIT = 20;

/**
 * @param {string} keyword
 * @param {{ limit?: number; offset?: number }} [opts]
 */
export async function searchItems(keyword, opts = {}) {
  const limit = Math.min(Math.max(Number(opts.limit) || DEFAULT_LIMIT, 1), 50);
  const offset = Math.max(Number(opts.offset) || 0, 0);

  const params = new URLSearchParams({
    q: keyword,
    limit: String(limit),
    offset: String(offset),
  });

  const url = `${config.api}/buy/browse/v1/item_summary/search?${params}`;

  const doRequest = async () => {
    const token = await getApplicationAccessToken();
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-EBAY-C-MARKETPLACE-ID": config.marketplaceId,
      },
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  };

  let { res, data } = await doRequest();

  if (res.status === 401) {
    invalidateTokenCache();
    ({ res, data } = await doRequest());
  }

  if (!res.ok) {
    const err = new Error(
      data.message ||
        data.errorMessage ||
        `eBay Browse API error (${res.status})`
    );
    err.status = res.status;
    err.code = "EBAY_API_ERROR";
    err.details = data;
    throw err;
  }

  return normalizeSearchResponse(data, { limit, offset });
}

/**
 * @param {any} raw
 * @param {{ limit: number; offset: number }} page
 */
function normalizeSearchResponse(raw, page) {
  const summaries = Array.isArray(raw.itemSummaries) ? raw.itemSummaries : [];

  const items = summaries.map((item) => ({
    id: item.itemId ?? null,
    title: item.title ?? "",
    price: formatPrice(item.price),
    condition: item.condition ?? null,
    conditionId: item.conditionId ?? null,
    imageUrl: item.image?.imageUrl ?? item.thumbnailImages?.[0]?.imageUrl ?? null,
    listingUrl: resolveListingUrl(item),
  }));

  return {
    queryMeta: {
      totalHint: typeof raw.total === "number" ? raw.total : null,
      limit: page.limit,
      offset: page.offset,
      hasMore: Boolean(raw.next),
    },
    autoCorrectedQuery: raw.autoCorrections?.q ?? null,
    items,
  };
}

function formatPrice(price) {
  if (!price || price.value == null) return null;
  return {
    value: String(price.value),
    currency: price.currency ?? "USD",
  };
}

function resolveListingUrl(item) {
  if (item.itemWebUrl) return item.itemWebUrl;
  const legacy = item.legacyItemId || legacyIdFromRestItemId(item.itemId);
  if (legacy) return `https://www.ebay.com/itm/${legacy}`;
  return null;
}

/** REST item ids look like `v1|123456789012|0`; middle segment is the classic listing id. */
function legacyIdFromRestItemId(itemId) {
  if (!itemId || typeof itemId !== "string") return null;
  const parts = itemId.split("|");
  if (parts.length >= 2 && /^\d+$/.test(parts[1])) return parts[1];
  return null;
}
