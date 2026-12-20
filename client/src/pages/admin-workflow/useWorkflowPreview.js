import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'

export function useWorkflowPreview() {
  const [params, setParams] = useSearchParams()
  const preview = params.get('preview')
  function changePreview(value, view) {
    const next = new URLSearchParams(params)
    if (value) next.set('preview', value)
    else next.delete('preview')
    if (view) next.set('view', view)
    setParams(next, { replace: true })
  }

  useEffect(() => {
    if (preview !== 'loading') return
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params)
      next.delete('preview')
      setParams(next, { replace: true })
    }, 800)
    return () => clearTimeout(timer)
  }, [params, preview, setParams])

  return { preview, changePreview, view: params.get('view') }
}
