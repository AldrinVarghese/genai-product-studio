// The main screen: loads the batch, lets a reviewer filter, approve/reject with the
// keyboard, and export the approved images for publishing.
import { useEffect, useMemo, useState } from 'react'
import { useManifest } from './useManifest.js'
import { useReviews } from './useReviews.js'
import FilterBar from './components/FilterBar.jsx'
import ImageCard from './components/ImageCard.jsx'

export default function App() {
  const { manifest, error } = useManifest()
  const { decisions, decide, reset } = useReviews()
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)

  const items = manifest?.items ?? []   // ?. and ?? = "if manifest isn't loaded yet, use []"

  // Derived data: recalculated only when its inputs change (useMemo = cache).
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      const decision = decisions[item.id] ?? 'pending'
      const matchesFilter =
        filter === 'all' ||
        (filter === 'pass' && item.status === 'pass') ||
        (filter === 'fail' && item.status === 'fail') ||
        filter === decision
      const matchesSearch = !q || item.product.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q)
      return matchesFilter && matchesSearch
    })
  }, [items, decisions, filter, search])

  const counts = useMemo(() => ({
    all: items.length,
    pass: items.filter((i) => i.status === 'pass').length,
    fail: items.filter((i) => i.status === 'fail').length,
    pending: items.filter((i) => !decisions[i.id]).length,
    approved: items.filter((i) => decisions[i.id] === 'approved').length,
    rejected: items.filter((i) => decisions[i.id] === 'rejected').length,
  }), [items, decisions])

  // Keyboard shortcuts so a reviewer can go through hundreds of images quickly:
  // ← / → move, A approve, R reject.
  useEffect(() => {
    function onKey(e) {
      if (e.target.tagName === 'INPUT') return            // don't hijack typing in the search box
      const current = visible[selectedIndex]
      if (e.key === 'ArrowRight') setSelectedIndex((i) => Math.min(i + 1, visible.length - 1))
      if (e.key === 'ArrowLeft') setSelectedIndex((i) => Math.max(i - 1, 0))
      if (!current) return
      if (e.key === 'a' || e.key === 'A') { decide(current.id, 'approved'); setSelectedIndex((i) => Math.min(i + 1, visible.length - 1)) }
      if (e.key === 'r' || e.key === 'R') { decide(current.id, 'rejected'); setSelectedIndex((i) => Math.min(i + 1, visible.length - 1)) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey) // cleanup when deps change/unmount
  }, [visible, selectedIndex, decide])

  // Keep the selection inside the list when the filter changes.
  useEffect(() => { setSelectedIndex(0) }, [filter, search])

  function exportApproved() {
    const approved = items
      .filter((i) => decisions[i.id] === 'approved')
      .map(({ id, sku, product, template, file, prompt }) => ({ id, sku, product, template, file, seed: prompt.seed }))
    const blob = new Blob([JSON.stringify(approved, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'approved-images.json'
    link.click()
  }

  if (error) return <main className="page"><p className="error">{error}</p></main>
  if (!manifest) return <main className="page"><p>Loading batch…</p></main>

  const reviewed = counts.approved + counts.rejected

  return (
    <main className="page">
      <header className="header">
        <div>
          <h1>GenAI Product Image Review</h1>
          <p className="muted">
            Batch from <b>{manifest.provider}</b> provider · template v{manifest.template_version} · {manifest.created}
          </p>
        </div>
        <div className="header__actions">
          <button className="btn" onClick={reset}>Reset decisions</button>
          <button className="btn btn--primary" onClick={exportApproved} disabled={!counts.approved}>
            Export {counts.approved} approved
          </button>
        </div>
      </header>

      <section className="stats">
        <Stat label="Generated" value={manifest.summary.total} />
        <Stat label="Passed auto-QC" value={manifest.summary.passed} />
        <Stat label="Failed auto-QC" value={manifest.summary.failed} />
        <Stat label="Reviewed by human" value={`${reviewed} / ${items.length}`} />
      </section>

      <FilterBar filter={filter} setFilter={setFilter} search={search} setSearch={setSearch} counts={counts} />
      <p className="muted hint">Tip: click a card, then use ← → to move, A to approve, R to reject.</p>

      <section className="grid">
        {visible.map((item, index) => (
          <ImageCard
            key={item.id}                       // key helps React track each card in a list
            item={item}
            decision={decisions[item.id]}
            selected={index === selectedIndex}
            onSelect={() => setSelectedIndex(index)}
            onDecide={(value) => decide(item.id, value)}
          />
        ))}
        {visible.length === 0 && <p className="muted">No images match this filter.</p>}
      </section>
    </main>
  )
}

// A tiny presentational component (no state, just shows props).
function Stat({ label, value }) {
  return (
    <div className="stat">
      <div className="stat__value">{value}</div>
      <div className="stat__label">{label}</div>
    </div>
  )
}
