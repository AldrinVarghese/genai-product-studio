// Three layouts for the same data — the reviewer picks the one that suits the task.
// Focus  = list + big preview + checks (fastest for one-by-one review, keyboard first)
// Gallery = visual grid (spot visual problems across many images at once)
// Board  = columns by stage (see where the batch stands, move work along)
import { useState } from 'react'
import Icon from './Icon.jsx'
import { StatusBadge } from './Bits.jsx'
import { ChecksList, DecisionBar, DetailHeader, HowMade, Verdict } from './ImageDetail.jsx'
import { reviewState, templateLabel } from '../labels.js'

export function Empty({ onClear }) {
  return (
    <div className="empty">
      <span className="empty__icon"><Icon name="search" size={20} /></span>
      <b>No images match this view</b>
      <p>Change the filter or clear the search to see the rest of the batch.</p>
      <button className="btn btn--secondary" onClick={onClear}>Clear filters</button>
    </div>
  )
}

// Hover to inspect: the image zooms 2x around the pointer so artifacts are easy to spot.
function Stage({ item }) {
  const [zoom, setZoom] = useState(null)
  return (
    <div
      className={`stage ${zoom ? 'is-zoom' : ''}`}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        setZoom(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`)
      }}
      onMouseLeave={() => setZoom(null)}
    >
      <img key={item.id} src={item.file} alt={`${item.product}, ${templateLabel(item.template)}`} style={{ transformOrigin: zoom ?? 'center' }} />
      <span className="stage__hint"><Icon name="search" size={12} /> Hover to inspect at 2x</span>
    </div>
  )
}

export function FocusView({ visible, current, decisions, onSelect, onDecide }) {
  const [howOpen, setHowOpen] = useState(false)
  return (
    <div className="focus">
      <nav className="panel rail" aria-label="Images in this view">
        <div className="rail__head">{visible.length} images <span><kbd>←</kbd><kbd>→</kbd> to move</span></div>
        <ul>
          {visible.map((item, i) => {
            const s = reviewState(item, decisions[item.id])
            return (
              <li key={item.id} className="enter-row" style={{ '--i': Math.min(i, 14) }}>
                <button className={`rail__item ${item.id === current?.id ? 'is-on' : ''}`} onClick={() => onSelect(item.id)} aria-current={item.id === current?.id}>
                  <img src={item.file} alt="" loading="lazy" />
                  <span className="rail__text">
                    <b>{item.product}</b>
                    <small>{templateLabel(item.template)}</small>
                  </span>
                  <StatusBadge tone={s.tone} size="sm">{s.word}</StatusBadge>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      {current && (
        <>
          <section className="panel focus__stage enter" style={{ '--i': 2 }}>
            <Stage item={current} />
          </section>
          <section className="panel focus__detail enter" style={{ '--i': 3 }} key={current.id}>
            <div className="focus__scroll">
              <DetailHeader item={current} decision={decisions[current.id]} />
              <Verdict item={current} />
              <ChecksList item={current} />
              <button className="disclose" aria-expanded={howOpen} onClick={() => setHowOpen(!howOpen)}>
                <Icon name="sparkle" size={14} /> How this image was made
                <Icon name="right" size={13} className="disclose__chev" />
              </button>
              {howOpen && <HowMade item={current} />}
            </div>
            <DecisionBar item={current} decision={decisions[current.id]} onDecide={onDecide} />
          </section>
        </>
      )}
    </div>
  )
}

export function GalleryView({ visible, decisions, onOpen, onDecideFor }) {
  return (
    <div className="gallery">
      {visible.map((item, i) => {
        const s = reviewState(item, decisions[item.id])
        return (
          <article key={item.id} className={`gcard gcard--${s.key} enter`} style={{ '--i': Math.min(i, 16) }}>
            <button className="gcard__open" onClick={() => onOpen(item.id)} aria-label={`Open ${item.product}, ${templateLabel(item.template)}`}>
              <span className="gcard__img"><img src={item.file} alt="" loading="lazy" /></span>
            </button>
            <div className="gcard__body">
              <div className="gcard__row">
                <b>{item.product}</b>
                <span className="gcard__score">{Math.round(item.quality.score * 100)}<small>/100</small></span>
              </div>
              <small>{templateLabel(item.template)} · seed {item.prompt.seed}</small>
              <div className="gcard__row">
                <StatusBadge tone={s.tone} size="sm">{s.word}</StatusBadge>
                {!decisions[item.id] ? (
                  <span className="gcard__acts">
                    <button className="icon-btn icon-btn--light fade-act" aria-label={`Reject ${item.product}`} onClick={() => onDecideFor(item.id, 'rejected')}><Icon name="x" size={14} /></button>
                    <button className="btn btn--primary btn--sm" onClick={() => onDecideFor(item.id, 'approved')}><Icon name="check" size={13} /> Approve</button>
                  </span>
                ) : (
                  <button className="btn btn--ghost btn--sm" onClick={() => onDecideFor(item.id, null)}><Icon name="undo" size={13} /> Undo</button>
                )}
              </div>
              {item.status === 'fail' && <p className="gcard__why"><Icon name="alert" size={12} /> {item.quality.checks.find((c) => !c.passed).detail}</p>}
            </div>
          </article>
        )
      })}
    </div>
  )
}

const COLUMNS = [
  { key: 'fix', title: 'Needs a fix', tone: 'amber', note: 'Failed auto-QC — check why, then reject or approve' },
  { key: 'ready', title: 'Ready to review', tone: 'blue', note: 'Passed auto-QC — confirm the product looks right' },
  { key: 'approved', title: 'Approved', tone: 'green', note: 'Will be in the export' },
  { key: 'rejected', title: 'Rejected', tone: 'red', note: 'Regenerate with a new seed or template' },
]

export function BoardView({ visible, decisions, onOpen, onDecideFor }) {
  return (
    <div className="board">
      {COLUMNS.map((col, ci) => {
        const cards = visible.filter((item) => reviewState(item, decisions[item.id]).key === col.key)
        return (
          <section key={col.key} className="panel column enter" style={{ '--i': ci + 1 }}>
            <header className="column__head">
              <StatusBadge tone={col.tone}>{col.title}</StatusBadge>
              <span className="count-chip">{cards.length}</span>
            </header>
            <p className="column__note">{col.note}</p>
            <div className="column__list">
              {cards.map((item, i) => (
                <article key={item.id} className="bcard enter-row" style={{ '--i': Math.min(i, 14) }}>
                  <button className="bcard__open" onClick={() => onOpen(item.id)} aria-label={`Open ${item.product}, ${templateLabel(item.template)}`}>
                    <img src={item.file} alt="" loading="lazy" />
                    <span>
                      <b>{item.product}</b>
                      <small>{templateLabel(item.template)} · {Math.round(item.quality.score * 100)}/100</small>
                    </span>
                  </button>
                  {col.key === 'fix' && <p className="bcard__why">{item.quality.checks.find((c) => !c.passed).detail}</p>}
                  <div className="bcard__acts">
                    {decisions[item.id] ? (
                      <button className="btn btn--ghost btn--sm" onClick={() => onDecideFor(item.id, null)}><Icon name="undo" size={13} /> Move back</button>
                    ) : (
                      <>
                        <button className="btn btn--ghost btn--sm fade-act" onClick={() => onDecideFor(item.id, 'rejected')}>Reject</button>
                        <button className="btn btn--primary btn--sm" onClick={() => onDecideFor(item.id, 'approved')}><Icon name="check" size={13} /> Approve</button>
                      </>
                    )}
                  </div>
                </article>
              ))}
              {!cards.length && <p className="column__empty">No images in this stage</p>}
            </div>
          </section>
        )
      })}
    </div>
  )
}
