import cors from "cors";
import express from "express";
import { assertConfig, config } from "./config.js";
import { searchItems } from "./ebay.js";

assertConfig();
if (config.mockEbay) {
  console.log("EBAY_MOCK: serving search results from server/data/mock-search.json");
}

const app = express();
app.use(cors({ origin: true }));

const upstreamErrors = {
  OAUTH_FAILED: { code: "AUTH_ERROR", fallback: "Failed to obtain eBay access token." },
  EBAY_API_ERROR: { code: "EBAY_API_ERROR", fallback: "eBay API request failed." },
};

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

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
    res.json(await searchItems(q, { limit, offset }));
  } catch (err) {
    const mapped = upstreamErrors[err.code];
    if (mapped) {
      const status =
        err.status >= 400 && err.status < 600 ? err.status : 502;
      return res.status(status).json({
        error: {
          code: mapped.code,
          message: err.message || mapped.fallback,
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

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
