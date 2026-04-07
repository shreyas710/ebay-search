import { useCallback, useState } from 'react'
import './App.css'

const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function fetchSearch(q) {
  const qs = new URLSearchParams({ q })
  const path = `/search?${qs}`
  const url = apiBase ? `${apiBase}${path}` : path
  return fetch(url)
}

export default function App() {
  const [input, setInput] = useState('')
  const [items, setItems] = useState([])
  const [queryMeta, setQueryMeta] = useState(null)
  const [autoCorrected, setAutoCorrected] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [lastQuery, setLastQuery] = useState('')

  const runSearch = useCallback(async (q) => {
    const trimmed = q.trim()
    if (!trimmed) {
      setError({ message: 'Enter a product name to search.' })
      return
    }
    setLoading(true)
    setError(null)
    setAutoCorrected(null)
    try {
      const res = await fetchSearch(trimmed)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg =
          data.error?.message || `Request failed (${res.status})`
        setItems([])
        setQueryMeta(null)
        setError({ message: msg, code: data.error?.code })
        setLastQuery(trimmed)
        return
      }
      setItems(data.items ?? [])
      setQueryMeta(data.queryMeta ?? null)
      setAutoCorrected(data.autoCorrectedQuery ?? null)
      setLastQuery(trimmed)
    } catch (e) {
      setItems([])
      setQueryMeta(null)
      setError({
        message:
          e instanceof TypeError
            ? 'Network error — is the API server running?'
            : 'Something went wrong.',
      })
      setLastQuery(trimmed)
    } finally {
      setLoading(false)
    }
  }, [])

  function onSubmit(e) {
    e.preventDefault()
    runSearch(input)
  }

  return (
    <div className="app">
      <header className="header">
        <h1 className="title">eBay product search</h1>
        <p className="subtitle">
          Search live listings via the Browse API (credentials stay on the server).
        </p>
        <form className="search-form" onSubmit={onSubmit}>
          <label className="sr-only" htmlFor="q">
            Search keyword
          </label>
          <input
            id="q"
            className="search-input"
            type="search"
            placeholder="e.g. wireless headphones"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={100}
            autoComplete="off"
            disabled={loading}
          />
          <button className="search-btn" type="submit" disabled={loading}>
            {loading ? 'Searching…' : 'Search'}
          </button>
        </form>
      </header>

      <main className="main">
        {error && (
          <div className="banner banner-error" role="alert">
            <strong>Could not load results.</strong> {error.message}
            {error.code && (
              <span className="banner-code"> ({error.code})</span>
            )}
          </div>
        )}

        {loading && (
          <div className="state state-loading" aria-live="polite">
            <div className="spinner" aria-hidden />
            <p>Fetching listings…</p>
          </div>
        )}

        {!loading && lastQuery && !error && items.length === 0 && (
          <div className="state state-empty">
            <p>
              No items found for <strong>{lastQuery}</strong>.
            </p>
          </div>
        )}

        {autoCorrected && (
          <p className="hint">
            Showing results for <strong>{autoCorrected}</strong> (spelling
            adjusted).
          </p>
        )}

        {queryMeta?.totalHint != null && items.length > 0 && (
          <p className="meta">
            About {queryMeta.totalHint.toLocaleString()} matches
            {queryMeta.hasMore ? ' (showing first page)' : ''}.
          </p>
        )}

        <ul className="grid">
          {items.map((item) => (
            <li key={item.id || item.title} className="card">
              <a
                className="card-link"
                href={item.listingUrl || '#'}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!item.listingUrl}
                onClick={(e) => {
                  if (!item.listingUrl) e.preventDefault()
                }}
              >
                <div className="card-image-wrap">
                  {item.imageUrl ? (
                    <img
                      className="card-image"
                      src={item.imageUrl}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <div className="card-image-placeholder">No image</div>
                  )}
                </div>
                <div className="card-body">
                  <h2 className="card-title">{item.title}</h2>
                  <p className="card-price">
                    {item.price
                      ? `${item.price.currency} ${item.price.value}`
                      : 'Price on request'}
                  </p>
                  {item.condition && (
                    <p className="card-condition">{item.condition}</p>
                  )}
                </div>
              </a>
            </li>
          ))}
        </ul>
      </main>

      <footer className="footer">
        <p>
          Results link to eBay. Not affiliated with eBay Inc.
        </p>
      </footer>
    </div>
  )
}
