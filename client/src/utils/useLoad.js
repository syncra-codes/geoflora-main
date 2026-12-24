import { useEffect, useState } from 'react'

// Runs `load` again whenever it changes (make it with useCallback). The last data stays on screen
// while newer data is on its way, so typing in a search box does not blank the page.
export function useLoad(load) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({})

  useEffect(() => {
    let current = true
    load().then(
      data => { if (current) setResult({ load, attempt, data }) },
      error => { if (current) setResult(last => ({ load, attempt, data: last.data, error })) },
    )
    return () => { current = false }
  }, [load, attempt])

  const fresh = result.load === load && result.attempt === attempt
  return {
    data: result.data,
    error: fresh ? result.error : undefined,
    loading: !fresh,
    reload: () => setAttempt(value => value + 1),
  }
}
