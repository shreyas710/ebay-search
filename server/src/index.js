import cors from "cors";
import express from "express";
import { assertConfig, config } from "./config.js";
import { searchItems } from "./ebayBrowse.js";
import { getApplicationAccessToken, invalidateTokenCache } from "./ebayAuth.js";

assertConfig();

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

/**
 * GET /search?q=keyword&limit=20&offset=0
 */
app.get("/search", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

  if (!q) {
    return res.status(400).json({
      error: {
        code: "INVALID_QUERY",
        message: "Query parameter `q` is required and must be a non-empty string.",
      },
    });
  }

  if (q.length > 100) {
    return res.status(400).json({
      error: {
        code: "QUERY_TOO_LONG",
        message: "Search text must be at most 100 characters (eBay API limit).",
      },
    });
  }

  const limit = req.query.limit != null ? Number(req.query.limit) : undefined;
  const offset = req.query.offset != null ? Number(req.query.offset) : undefined;

  if (
    (req.query.limit != null && !Number.isFinite(limit)) ||
    (req.query.offset != null && !Number.isFinite(offset))
  ) {
    return res.status(400).json({
      error: {
        code: "INVALID_PAGINATION",
        message: "`limit` and `offset` must be numbers when provided.",
      },
    });
  }

  try {
    const payload = await searchItems(q, { limit, offset });
    res.json(payload);
  } catch (err) {
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 502;

    if (err.code === "OAUTH_FAILED") {
      return res.status(status).json({
        error: {
          code: "AUTH_ERROR",
          message: err.message || "Failed to obtain eBay access token.",
        },
      });
    }

    if (err.code === "EBAY_API_ERROR") {
      return res.status(status).json({
        error: {
          code: "EBAY_API_ERROR",
          message: err.message || "eBay API request failed.",
        },
      });
    }

    console.error(err);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Unexpected server error.",
      },
    });
  }
});

/** Warm OAuth cache on startup so the first search is faster. */
getApplicationAccessToken().catch(() => {
  invalidateTokenCache();
});

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
