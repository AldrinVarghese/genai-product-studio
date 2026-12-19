// Small shared pieces: status badge, score ring, count-up number, segmented control.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// Status = tinted fill + border + dot + a word. Never colour alone.
export function StatusBadge({ tone, children, size = 'md' }) {
  return (
    <span className={`badge badge--${tone} badge--${size}`}>
      <span className="badge__dot" />
      {children}
    </span>
  )
}

// Overall QC score as a ring that fills on entry (stroke-dashoffset animation).
export function ScoreRing({ score, passed, size = 56 }) {
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  return (
    <div className={`ring ring--${passed ? 'pass' : 'fail'}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="ring__track" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="ring__fill"
          style={{ strokeDasharray: c, '--ring-off': c * (1 - score), '--ring-full': c }}
        />
      </svg>
      <span className="ring__value">{Math.round(score * 100)}</span>
    </div>
  )
}

// Numbers tick up from their previous value (tabular digits so they don't jitter).
export function CountUp({ value, duration = 700 }) {
  const [shown, setShown] = useState(value)
  const from = useRef(0)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = from.current
    from.current = value
    if (reduce || start === value) { setShown(value); return }
    let frame
    const t0 = performance.now()
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(start + (value - start) * eased))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration])
  return <span className="num">{shown}</span>
}

// Pill segmented control whose dark indicator glides to the active option.
export function Segmented({ options, value, onChange, label }) {
  const wrap = useRef(null)
  const [ind, setInd] = useState(null)
  useLayoutEffect(() => {
    // Measure the active button; re-measure when fonts load or the control resizes.
    const measure = () => {
      const el = wrap.current?.querySelector('[aria-pressed="true"]')
      if (el) setInd({ x: el.offsetLeft, w: el.offsetWidth })
    }
    measure()
    document.fonts?.ready.then(measure)
    const ro = new ResizeObserver(measure)
    if (wrap.current) ro.observe(wrap.current)
    return () => ro.disconnect()
  }, [value, options])
  return (
    <div className="seg" ref={wrap} role="group" aria-label={label}>
      {ind && <span className="seg__ind" style={{ transform: `translateX(${ind.x}px)`, width: ind.w }} />}
      {options.map((o) => (
        <button key={o.value} type="button" className="seg__btn" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.icon}
          {o.label}
          {o.count !== undefined && <span className="seg__count">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}
