// Stores the reviewer's decisions (approved / rejected) and remembers them in localStorage,
// so a page refresh doesn't lose work.
import { useEffect, useState } from 'react'

const KEY = 'genai-review-decisions'

export function useReviews() {
  // The function passed to useState runs only once, to read the saved value.
  const [decisions, setDecisions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {}
    } catch {
      return {}
    }
  })

  // Whenever decisions change, save them.
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(decisions))
  }, [decisions])

  // Never change state directly; always create a NEW object (immutability).
  const decide = (id, value) => setDecisions((prev) => ({ ...prev, [id]: value }))
  const reset = () => setDecisions({})

  return { decisions, decide, reset }
}
