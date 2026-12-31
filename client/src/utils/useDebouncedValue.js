import { useEffect, useState } from 'react'

// Delays updating a rapidly changing value (such as a search box) so requests stay calm.
// Clearing to an empty string returns immediately so "Clear filters" feels instant.
export function useDebouncedValue(value, delay = 250) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    if (!value) return undefined
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])

  return value ? debounced : value
}
