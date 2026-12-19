// Remembers the viewer's layout, theme and motion style, and puts theme + motion
// on <html> so the CSS variables in tokens.css switch everything at once.
import { useEffect, useState } from 'react'

const KEY = 'genai-review-prefs'
const DEFAULTS = { layout: 'focus', theme: 'glass', motion: 'premium' }

export function usePrefs() {
  const [prefs, setPrefs] = useState(() => {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }
    } catch {
      return DEFAULTS
    }
  })

  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme
    document.documentElement.dataset.motion = prefs.motion
    try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* ignore */ }
  }, [prefs])

  const setPref = (name, value) => setPrefs((prev) => ({ ...prev, [name]: value }))
  return [prefs, setPref]
}
