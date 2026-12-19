// Everything a reviewer needs to decide on ONE image: verdict, the 6 checks,
// how the image was made (progressive disclosure) and the Approve / Reject bar.
import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import { ScoreRing, StatusBadge } from './Bits.jsx'
import { checkLabel, reviewState, templateLabel } from '../labels.js'

export function Verdict({ item }) {
  const failed = item.quality.checks.filter((c) => !c.passed)
  const total = item.quality.checks.length
  if (!failed.length) return <p className="verdict verdict--pass">Passes all {total} automatic checks. Check that the product looks right, then approve.</p>
  return (
    <p className="verdict verdict--fail">
      Fails {failed.length} of {total} checks: {failed.map((c) => c.detail).join('; ')}.
    </p>
  )
}

export function ChecksList({ item }) {
  return (
    <ul className="checks">
      {item.quality.checks.map((c, i) => (
        <li key={c.name} className={`check ${c.passed ? 'is-pass' : 'is-fail'}`} style={{ '--i': i }}>
          <span className="check__icon"><Icon name={c.passed ? 'check' : 'x'} size={12} stroke={2.2} /></span>
          <span className="check__name">{checkLabel(c.name)}</span>
          <span className="check__detail">{c.detail}</span>
          <span className="check__word">{c.passed ? 'Pass' : 'Fail'}</span>
        </li>
      ))}
    </ul>
  )
}

// "How it was made": numbered steps on a thin spine that end in the score formula.
export function HowMade({ item }) {
  const p = item.prompt
  const passed = item.quality.checks.filter((c) => c.passed).length
  const total = item.quality.checks.length
  const rules = [
    p.rules.white_background ? 'pure white background' : 'any background',
    `product fills ${Math.round(p.rules.min_fill * 100)}%+ of frame`,
  ]
  return (
    <div className="how">
      <div className="how__head">
        <span className="spark-tile"><Icon name="sparkle" size={14} /></span>
        <b>How this image was made</b>
        <span className="tag tag--ai">AI generated</span>
      </div>
      <ol className="how__steps">
        <li><small>Template</small><b>{templateLabel(item.template)} · v{p.template_version}</b><span>Rules: {rules.join(' · ')}</span></li>
        <li><small>Prompt</small><span className="how__prompt">{p.positive}</span></li>
        <li><small>Negative prompt</small><span className="how__prompt">{p.negative}</span></li>
        <li><small>Seed</small><b>{p.seed}</b><span>Same seed + prompt + settings gives the same image, so any result can be reproduced.</span></li>
        <li className="how__eq"><small>Score</small><b>{passed} of {total} checks passed = {Math.round(item.quality.score * 100)}%</b><span>Generated in {item.seconds}s</span></li>
      </ol>
    </div>
  )
}

export function DecisionBar({ item, decision, onDecide }) {
  if (decision) {
    const s = reviewState(item, decision)
    return (
      <div className="decision decision--done">
        <StatusBadge tone={s.tone}>{s.word}</StatusBadge>
        <span className="decision__note">Saved on this device.</span>
        <button className="btn btn--ghost" onClick={() => onDecide(null)}>
          <Icon name="undo" size={14} /> Undo
        </button>
      </div>
    )
  }
  return (
    <div className="decision">
      <button className="btn btn--secondary" onClick={() => onDecide('rejected')}>
        <Icon name="x" size={14} /> Reject <kbd>R</kbd>
      </button>
      <button className="btn btn--primary" onClick={() => onDecide('approved')}>
        <Icon name="check" size={14} /> Approve <kbd>A</kbd>
      </button>
    </div>
  )
}

export function DetailHeader({ item, decision }) {
  const s = reviewState(item, decision)
  return (
    <div className="dhead">
      <div>
        <h2>{item.product}</h2>
        <p>{item.sku} · {templateLabel(item.template)} · seed {item.prompt.seed}</p>
        <StatusBadge tone={s.tone}>{s.word}</StatusBadge>
      </div>
      <ScoreRing key={item.id} score={item.quality.score} passed={item.status === 'pass'} />
    </div>
  )
}

// Full detail in a side drawer (used by Gallery and Board). Locks page scroll while open.
export function Drawer({ item, decision, onDecide, onClose, onPrev, onNext, position }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const y = window.scrollY
    document.body.classList.add('is-locked')
    document.body.style.top = `-${y}px`
    requestAnimationFrame(() => setOpen(true))
    return () => {
      document.body.classList.remove('is-locked')
      document.body.style.top = ''
      window.scrollTo(0, y)
    }
  }, [])
  return (
    <div className={`drawer-wrap ${open ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-label={`${item.product} details`}>
      <button className="scrim" aria-label="Close details" onClick={onClose} />
      <aside className="drawer">
        <div className="drawer__bar">
          <button className="btn btn--ghost" onClick={onClose}><Icon name="left" size={14} /> Back</button>
          <span className="drawer__pos">{position}</span>
          <span className="drawer__nav">
            <button className="icon-btn icon-btn--light" aria-label="Previous image" onClick={onPrev}><Icon name="left" size={15} /></button>
            <button className="icon-btn icon-btn--light" aria-label="Next image" onClick={onNext}><Icon name="right" size={15} /></button>
          </span>
        </div>
        <div className="drawer__body" key={item.id}>
          <div className="stage stage--drawer"><img src={item.file} alt={`${item.product}, ${templateLabel(item.template)}`} /></div>
          <DetailHeader item={item} decision={decision} />
          <Verdict item={item} />
          <ChecksList item={item} />
          <HowMade item={item} />
        </div>
        <DecisionBar item={item} decision={decision} onDecide={onDecide} />
      </aside>
    </div>
  )
}
