// The top of the page: navbar, KPI cards (they double as filters) and the pipeline strip.
import Icon from './Icon.jsx'
import { CountUp } from './Bits.jsx'
import { formatDate } from '../labels.js'

export function TopBar({ manifest, search, setSearch, theme, setTheme, searchRef }) {
  return (
    <header className="topbar">
      <div className="topbar__left">
        <span className="mark" aria-hidden="true"><Icon name="sparkle" size={15} /></span>
        <span className="topbar__name">Product Studio</span>
        <span className="topbar__crumb">/ Image review</span>
      </div>
      <label className="topbar__search">
        <Icon name="search" size={15} />
        <input
          ref={searchRef}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product or SKU, eg: lamp"
          aria-label="Search product or SKU"
        />
        <kbd>/</kbd>
      </label>
      <div className="topbar__right">
        <span className="topbar__meta">
          <span className="live-dot" /> Batch · {manifest.provider} · templates v{manifest.template_version}
        </span>
        <button
          className="icon-btn"
          aria-label={theme === 'glass' ? 'Switch to Studio (dark) theme' : 'Switch to Glass (light) theme'}
          onClick={() => setTheme(theme === 'glass' ? 'studio' : 'glass')}
        >
          <Icon name={theme === 'glass' ? 'moon' : 'sun'} size={17} />
        </button>
        <span className="topbar__divider" />
        <span className="topbar__user">
          <span>
            <b>Aldrin Varghese</b>
            <small>Reviewer</small>
          </span>
          <span className="avatar">AV</span>
        </span>
      </div>
    </header>
  )
}

const KPIS = [
  { key: 'all', label: 'Images generated', icon: 'image', tone: 'neutral', value: (c) => c.all, caption: (c, m) => `${m.summary.errors} errors` },
  { key: 'fail', label: 'Need a fix', icon: 'alert', tone: 'amber', value: (c) => c.fail, caption: (c) => `failed auto-QC` },
  { key: 'pass', label: 'Passed auto-QC', icon: 'shield', tone: 'green', value: (c) => c.pass, caption: (c) => `${Math.round((c.pass / c.all) * 100)}% pass rate` },
  { key: 'pending', label: 'Not reviewed', icon: 'user', tone: 'blue', value: (c) => c.pending, caption: (c) => `${c.all - c.pending} of ${c.all} reviewed`, meter: (c) => (c.all - c.pending) / c.all },
  { key: 'approved', label: 'Approved for export', icon: 'check', tone: 'purple', value: (c) => c.approved, caption: (c) => `${c.rejected} rejected` },
]

export function KpiRow({ counts, manifest, filter, setFilter }) {
  // Tilt + spotlight follow the pointer (hero cards only, never on tables).
  function onMove(e) {
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    e.currentTarget.style.setProperty('--mx', `${x * 100}%`)
    e.currentTarget.style.setProperty('--my', `${y * 100}%`)
    e.currentTarget.style.setProperty('--ry', `${(x - 0.5) * 8}deg`)
    e.currentTarget.style.setProperty('--rx', `${(0.5 - y) * 8}deg`)
  }
  function onLeave(e) {
    e.currentTarget.style.setProperty('--ry', '0deg')
    e.currentTarget.style.setProperty('--rx', '0deg')
  }

  return (
    <section className="kpis" aria-label="Batch summary">
      {KPIS.map((k, i) => {
        const value = k.value(counts)
        const meter = k.meter ? k.meter(counts) : counts.all ? value / counts.all : 0
        return (
          <button
            key={k.key}
            className={`kpi kpi--${k.tone} enter`}
            style={{ '--i': i + 1 }}
            aria-pressed={filter === k.key}
            onClick={() => setFilter(filter === k.key ? 'all' : k.key)}
            onMouseMove={onMove}
            onMouseLeave={onLeave}
          >
            <span className="kpi__top">
              <span className="kpi__chip"><Icon name={k.icon} size={17} /></span>
              <span className="kpi__value"><CountUp value={value} /></span>
            </span>
            <span className="kpi__label">{k.label}</span>
            <span className="kpi__foot">
              <span className="kpi__meter"><span style={{ '--w': meter }} /></span>
              <span className="kpi__caption">{k.caption(counts, manifest)}</span>
            </span>
          </button>
        )
      })}
    </section>
  )
}

export function PipelineStrip({ manifest, items, counts }) {
  const products = new Set(items.map((i) => i.sku)).size
  const templates = new Set(items.map((i) => i.template)).size
  const reviewed = counts.all - counts.pending
  const steps = [
    { icon: 'layers', label: 'Templates', value: `${templates} · v${manifest.template_version}`, state: 'done' },
    { icon: 'prompt', label: 'Prompts', value: `${products} products`, state: 'done' },
    { icon: 'cpu', label: 'Generated', value: `${counts.all} images`, state: 'done' },
    { icon: 'shield', label: 'Auto-QC', value: `${counts.pass} pass · ${counts.fail} fix`, state: 'done' },
    { icon: 'user', label: 'Human review', value: `${reviewed} of ${counts.all}`, state: counts.pending ? 'act' : 'done' },
    { icon: 'download', label: 'Export', value: counts.approved ? `${counts.approved} ready` : 'Nothing approved yet', state: counts.approved && !counts.pending ? 'done' : 'todo' },
  ]
  return (
    <ol className="strip enter" style={{ '--i': 6 }} aria-label="Pipeline progress">
      {steps.map((s, i) => (
        <li key={s.label} className={`strip__step strip__step--${s.state}`}>
          {i > 0 && <span className={`strip__line ${s.state !== 'todo' ? 'is-on' : ''}`} style={{ '--i': i }} />}
          <span className="strip__tile"><Icon name={s.icon} size={13} /></span>
          <span className="strip__text">
            <small>{s.label}</small>
            <b>{s.value}</b>
          </span>
        </li>
      ))}
      <li className="strip__when">Run {formatDate(manifest.created)}</li>
    </ol>
  )
}
