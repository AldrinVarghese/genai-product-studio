// A custom hook = a reusable function that holds React state + side effects.
// This one loads manifest.json (written by the Python pipeline) once, when the app starts.
import { useEffect, useState } from 'react'

export function useManifest(url = '/manifest.json') {
  const [manifest, setManifest] = useState(null) // the data, once loaded
  const [error, setError] = useState(null)       // an error message, if loading fails

  useEffect(() => {
    // useEffect runs AFTER the component appears on screen.
    // The empty-ish dependency list [url] means: run once (and again only if url changes).
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Could not load ${url} (${res.status}). Run the Python pipeline first.`)
        return res.json()
      })
      .then(setManifest)
      .catch((err) => setError(err.message))
  }, [url])

  return { manifest, error }
}
