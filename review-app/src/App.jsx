// The main screen: loads the batch, lets a reviewer filter, approve/reject with the
// keyboard in three layouts, and export the approved images for publishing.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useManifest } from './useManifest.js'
import { useReviews } from './useReviews.js'
import { usePrefs } from './usePrefs.js'
import Icon from './components/Icon.jsx'
import { Segmented } from './components/Bits.jsx'
import { KpiRow, PipelineStrip, TopBar } from './components/Overview.jsx'
import { BoardView, Empty, FocusView, GalleryView } from './components/Views.jsx'
import { Drawer } from './components/ImageDetail.jsx'
import { batchVerdict, reviewState } from './labels.js'

const LAYOUTS = [
  { value: 'focus', label: 'Focus', icon: <Icon name="focus" size={14} />, why: 'One image at a time, keyboard first — fastest for careful review' },
  { value: 'gallery', label: 'Gallery', icon: <Icon name="grid" size={14} />, why: 'See the whole batch — spot visual problems across images' },
  { value: 'board', label: 'Board', icon: <Icon name="board" size={14} />, why: 'Columns by stage — see where the batch stands at a glance' },
]
const MOTIONS = ['premium', 'fluid', 'cinematic', 'minimal']

export default function App() {
  const { manifest, error } = useManifest()
  const { decisions, decide, reset } = useReviews()
  const [prefs, setPref] = usePrefs()
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [currentId, setCurrentId] = useState(null)   // selected image in Focus
  const [drawerId, setDrawerId] = useState(null)     // open image in Gallery / Board
  const [toast, setToast] = useState(null)
  const [replay, setReplay] = useState(0)            // bump to replay the entrance animation
  const searchRef = useRef(null)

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

  const current = visible.find((i) => i.id === currentId) ?? visible[0]
  const index = current ? visible.indexOf(current) : -1
  const drawerItem = items.find((i) => i.id === drawerId)

  // Decide, show a toast with Undo, and (in Focus) move to the next image.
  function decideFor(id, value, advance = false) {
    const before = decisions[id] ?? null
    decide(id, value)
    if (value) {
      const item = items.find((i) => i.id === id)
      setToast({ id, before, text: `${item.product} · ${value === 'approved' ? 'approved' : 'rejected'}`, key: Date.now() })
    }
    if (advance && index < visible.length - 1) setCurrentId(visible[index + 1].id)
  }

  // Keyboard: ← → move, A approve, R reject, U undo, / search, Esc close.
  useEffect(() => {
    function onKey(e) {
      if (e.target.tagName === 'INPUT') {
        if (e.key === 'Escape') e.target.blur()
        return
      }
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); return }
      if (e.key === 'Escape') { setDrawerId(null); return }
      const list = visible
      const active = drawerItem ?? (prefs.layout === 'focus' ? current : null)
      const pos = active ? list.findIndex((i) => i.id === active.id) : -1
      const go = (n) => {
        const next = list[Math.max(0, Math.min(list.length - 1, pos + n))]
        if (!next) return
        if (drawerItem) setDrawerId(next.id)
        else setCurrentId(next.id)
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(1) }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(-1) }
      if (!active) return
      if (e.key === 'a' || e.key === 'A') { decideFor(active.id, 'approved', !drawerItem); if (drawerItem) go(1) }
      if (e.key === 'r' || e.key === 'R') { decideFor(active.id, 'rejected', !drawerItem); if (drawerItem) go(1) }
      if ((e.key === 'u' || e.key === 'U') && toast) undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey) // cleanup when deps change/unmount
  })

  // Toast disappears after 4 seconds.
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(t)
  }, [toast])

  function undo() {
    decide(toast.id, toast.before)
    setToast(null)
  }

  function switchTo(name, value) {
    setPref(name, value)
    setReplay((n) => n + 1)
  }

  function exportApproved() {
    const approved = items
      .filter((i) => decisions[i.id] === 'approved')
      .map(({ id, sku, product, template, file, prompt }) => ({ id, sku, product, template, file, seed: prompt.seed }))
    const blob = new Blob([JSON.stringify(approved, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'approved-images.json'
    link.click()
    setToast({ text: `Exported ${approved.length} approved images to approved-images.json`, key: Date.now() })
  }

  if (error) {
    return (
      <main className="state">
        <span className="state__icon state__icon--err"><Icon name="alert" size={22} /></span>
        <h1>The batch didn't load</h1>
        <p>{error}</p>
        <code>python -m pipeline.run_pipeline</code>
      </main>
    )
  }
  if (!manifest) {
    return (
      <main className="page">
        <div className="skeleton skeleton--bar" />
        <div className="kpis">{[1, 2, 3, 4, 5].map((n) => <div key={n} className="skeleton skeleton--kpi" />)}</div>
        <div className="skeleton skeleton--body" />
      </main>
    )
  }

  const v = batchVerdict(items)
  const layout = LAYOUTS.find((l) => l.value === prefs.layout)
  const clear = () => { setFilter('all'); setSearch('') }

  return (
    <>
      <div className="ambient" aria-hidden="true"><span /><span /><span /></div>
      <TopBar manifest={manifest} search={search} setSearch={setSearch} theme={prefs.theme} setTheme={(t) => switchTo('theme', t)} searchRef={searchRef} />
      <span className="route-line" key={`route-${replay}`} aria-hidden="true" />

      <main className="page" key={`page-${replay}`}>
        <section className="hero enter" style={{ '--i': 0 }}>
          <div>
            <p className="hero__eyebrow"><span className="tag tag--ai">AI batch</span> {counts.pending ? `${counts.pending} images waiting for review` : 'Every image has a decision'}</p>
            <h1 className="hero__title">
              {v.passed} of {items.length} images pass auto-QC.{' '}
              {v.failed > 0 && <span>{v.failed} need a fix{v.topCheck ? `, mostly ${v.topCheck} (${v.topCount})` : ''}.</span>}
            </h1>
          </div>
          <div className="hero__actions">
            <button className="btn btn--ghost" onClick={reset} disabled={counts.pending === counts.all}>
              <Icon name="refresh" size={14} /> Reset decisions
            </button>
            <button className="btn btn--primary" onClick={exportApproved} disabled={!counts.approved}>
              <Icon name="download" size={14} className="nudge-down" /> Export {counts.approved} approved
            </button>
          </div>
        </section>

        <KpiRow counts={counts} manifest={manifest} filter={filter} setFilter={setFilter} />
        <PipelineStrip manifest={manifest} items={items} counts={counts} />

        <div className="controls enter" style={{ '--i': 7 }}>
          <Segmented
            label="Filter images"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'fail', label: 'Needs a fix', count: counts.fail },
              { value: 'pass', label: 'Passed QC', count: counts.pass },
              { value: 'pending', label: 'Not reviewed', count: counts.pending },
              { value: 'approved', label: 'Approved', count: counts.approved },
              { value: 'rejected', label: 'Rejected', count: counts.rejected },
            ]}
          />
          <p className="controls__why">{layout.why}</p>
        </div>

        <div className={`view view--${prefs.layout}`} key={`${prefs.layout}-${replay}`}>
          {!visible.length ? (
            <Empty onClear={clear} />
          ) : prefs.layout === 'focus' ? (
            <FocusView visible={visible} current={current} decisions={decisions} onSelect={setCurrentId} onDecide={(val) => decideFor(current.id, val, !!val)} />
          ) : prefs.layout === 'gallery' ? (
            <GalleryView visible={visible} decisions={decisions} onOpen={setDrawerId} onDecideFor={decideFor} />
          ) : (
            <BoardView visible={visible} decisions={decisions} onOpen={setDrawerId} onDecideFor={decideFor} />
          )}
        </div>
      </main>

      {drawerItem && (
        <Drawer
          item={drawerItem}
          decision={decisions[drawerItem.id]}
          onDecide={(val) => decideFor(drawerItem.id, val)}
          onClose={() => setDrawerId(null)}
          position={`${visible.findIndex((i) => i.id === drawerItem.id) + 1} of ${visible.length} · ${reviewState(drawerItem, decisions[drawerItem.id]).word}`}
          onPrev={() => { const p = visible.findIndex((i) => i.id === drawerItem.id); if (p > 0) setDrawerId(visible[p - 1].id) }}
          onNext={() => { const p = visible.findIndex((i) => i.id === drawerItem.id); if (p < visible.length - 1) setDrawerId(visible[p + 1].id) }}
        />
      )}

      {toast && (
        <div className="toast" key={toast.key} role="status">
          <Icon name="check" size={14} stroke={2.2} />
          <span>{toast.text}</span>
          {toast.id && <button onClick={undo}>Undo <kbd>U</kbd></button>}
        </div>
      )}

      <div className="dock" role="toolbar" aria-label="View settings">
        <Segmented label="Layout" value={prefs.layout} onChange={(val) => switchTo('layout', val)} options={LAYOUTS.map(({ value, label, icon }) => ({ value, label, icon }))} />
        <span className="dock__div" />
        <Segmented
          label="Theme"
          value={prefs.theme}
          onChange={(val) => switchTo('theme', val)}
          options={[{ value: 'glass', label: 'Glass', icon: <Icon name="sun" size={14} /> }, { value: 'studio', label: 'Studio', icon: <Icon name="moon" size={14} /> }]}
        />
        <span className="dock__div" />
        <label className="dock__motion">
          <Icon name="motion" size={14} />
          <select value={prefs.motion} onChange={(e) => switchTo('motion', e.target.value)} aria-label="Motion style">
            {MOTIONS.map((m) => <option key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}</option>)}
          </select>
        </label>
        <span className="dock__keys" title="Keyboard shortcuts"><Icon name="keyboard" size={14} /> <kbd>A</kbd><kbd>R</kbd><kbd>U</kbd><kbd>/</kbd></span>
      </div>
    </>
  )
}
