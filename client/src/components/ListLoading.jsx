import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import './listLoading.css'

export default function ListLoading({ title }) {
  const [params, setParams] = useSearchParams()

  useEffect(() => {
    // Simulate a completed request without adding latency to normal visits.
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params)
      next.delete('preview')
      setParams(next, { replace: true })
    }, 800)
    return () => clearTimeout(timer)
  }, [params, setParams])

  return <section className="staff-panel list-loading" role="status">
    <h1 className="staff-panel-title">{title}</h1>
    <p>Retrieving the current workspace data. Your filters are preserved.</p>
    <div aria-hidden="true"><span /><span /><span /></div>
  </section>
}
