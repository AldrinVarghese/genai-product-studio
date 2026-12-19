// One image in the review grid.
// "Props" are the inputs a parent component passes in (like function arguments).
import { useState } from 'react'

export default function ImageCard({ item, decision, selected, onSelect, onDecide }) {
  const [showPrompt, setShowPrompt] = useState(false) // local state: only this card cares

  const qcPassed = item.status === 'pass'

  return (
    <article
      className={`card ${selected ? 'card--selected' : ''} ${decision ? `card--${decision}` : ''}`}
      onClick={onSelect}
    >
      <img src={item.file} alt={`${item.product} — ${item.template}`} loading="lazy" />

      <div className="card__body">
        <div className="card__title">
          <strong>{item.product}</strong>
          <span className={`badge ${qcPassed ? 'badge--pass' : 'badge--fail'}`}>
            QC {qcPassed ? 'pass' : 'fail'} · {Math.round(item.quality.score * 100)}%
          </span>
        </div>
        <div className="muted">{item.sku} · {item.template}</div>

        {/* Show which automatic checks failed, with the reason */}
        {!qcPassed && (
          <ul className="fails">
            {item.quality.checks.filter((c) => !c.passed).map((c) => (
              <li key={c.name}>⚠ {c.name}: {c.detail}</li>
            ))}
          </ul>
        )}

        <button className="link" onClick={(e) => { e.stopPropagation(); setShowPrompt(!showPrompt) }}>
          {showPrompt ? 'Hide prompt' : 'Show prompt'}
        </button>
        {showPrompt && (
          <div className="prompt">
            <p><b>Prompt:</b> {item.prompt.positive}</p>
            <p><b>Negative:</b> {item.prompt.negative}</p>
            <p className="muted">seed {item.prompt.seed} · template v{item.prompt.template_version}</p>
          </div>
        )}

        <div className="actions">
          <button className="btn btn--approve" onClick={(e) => { e.stopPropagation(); onDecide('approved') }}>
            Approve (A)
          </button>
          <button className="btn btn--reject" onClick={(e) => { e.stopPropagation(); onDecide('rejected') }}>
            Reject (R)
          </button>
        </div>
      </div>
    </article>
  )
}
