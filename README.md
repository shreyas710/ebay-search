# eBay product search

Minimal full-stack app: **Express** backend calls the [eBay Browse API](https://developer.ebay.com/api-docs/buy/browse/resources/item_summary/methods/search) (`item_summary/search`) with **OAuth 2.0 client credentials**. **React + Vite** frontend provides search, loading and error states, and a responsive results grid.

## Prerequisites

- Node.js 20+ (LTS recommended)
- An eBay Developers account, an application with **Client ID** and **Client Secret**, and the **Buy APIs** (Browse) enabled for that keyset

## Local setup

1. **Clone** the repository and install dependencies:

   ```bash
   npm install
   ```

2. **Configure environment variables** for the API server:

   ```bash
   cp .env.example server/.env
   ```

   Edit `server/.env` and set `EBAY_CLIENT_ID` and `EBAY_CLIENT_SECRET`. Use `EBAY_API_ENV=sandbox` while testing against the [sandbox](https://developer.ebay.com/api-docs/static/oauth-tokens.html) if you prefer.

3. **Run both servers** (API + UI) from the repo root:

   ```bash
   npm run dev
   ```

   - Frontend: [http://localhost:5173](http://localhost:5173) (Vite dev server)
   - API: [http://localhost:3001](http://localhost:3001) (proxied as `/search` from Vite)

4. **Health check**: `GET http://localhost:3001/health`

### Scripts

| Command            | Description                                      |
| ------------------ | ------------------------------------------------ |
| `npm run dev`      | API (`server`) + web (`client`) in watch mode    |
| `npm run build`    | Production build of the React app into `client/dist` |
| `npm run start`    | Run the API only (production-style, no watch)    |

### Deploying the UI against a remote API

Build the client, then set `VITE_API_URL` to your API origin **at build time** (e.g. `VITE_API_URL=https://api.example.com npm run build -w client`). The API enables CORS for any origin so browsers can call it directly when configured this way.

## API contract

`GET /search?q=<keyword>&limit=<1-50>&offset=<n>`

**Success (200):** normalized JSON:

```json
{
  "queryMeta": {
    "totalHint": 12345,
    "limit": 20,
    "offset": 0,
    "hasMore": true
  },
  "autoCorrectedQuery": null,
  "items": [
    {
      "id": "v1|…|0",
      "title": "…",
      "price": { "value": "29.99", "currency": "USD" },
      "condition": "New",
      "conditionId": "1000",
      "imageUrl": "https://…",
      "listingUrl": "https://www.ebay.com/itm/…"
    }
  ]
}
```

**Errors:** `4xx/5xx` with `{ "error": { "code", "message" } }` for invalid query, OAuth failures, and eBay API errors.

Credentials never leave the server; the browser only talks to your backend (or a CORS-enabled deployment of it).

## Submission (evaluation)

Add GitHub user [**jshah11**](https://github.com/jshah11) as a collaborator on your **public** or **private** repository, or share access as required by the assignment.

## Tradeoffs and next steps

- **In-memory token cache** keeps implementation simple and avoids hitting the token endpoint on every search. A multi-instance deployment would need Redis (or similar) or shorter-lived tokens only, plus coordinated refresh.
- **Monorepo with npm workspaces** keeps one `npm install` and a single `npm run dev` story; alternatives like a Next.js app would merge UI and API but weren’t necessary here.
- **Listing URLs** prefer `itemWebUrl`, then `legacyItemId`, then parsing the REST `itemId` middle segment so cards usually link to the real View Item page even when some fields are omitted.
- **With more time**: pagination controls wired to `offset`/`limit`, structured logging and request IDs, rate limiting, integration tests with mocked eBay responses, optional `express.static` serving of `client/dist` for one-process demos, and tighter typing (TypeScript) end to end.

## References

- [Browse API: search](https://developer.ebay.com/api-docs/buy/browse/resources/item_summary/methods/search)
- [OAuth client credentials](https://developer.ebay.com/api-docs/static/oauth-client-credentials-grant.html)
