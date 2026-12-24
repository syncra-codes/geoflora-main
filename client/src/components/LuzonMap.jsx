// The province outlines with a pin per point. With `onPick`, a click gives back latitude and longitude.
import { useEffect, useState } from 'react'
import { frame } from '../utils/geo.js'
import './LuzonMap.css'

let outlines
const draw = () => (outlines ??= import('../assets/geo/luzon-provinces.json').then(module => frame(module.default)))

const steps = [1, 3, 9, 27]

export default function LuzonMap({ points = [], onPick, label }) {
  const [map, setMap] = useState(null)
  const [level, setLevel] = useState(0)
  const [centre, setCentre] = useState(null)

  useEffect(() => {
    let current = true
    draw().then(value => { if (current) setMap(value) })
    return () => { current = false }
  }, [])

  if (!map) return <p className="staff-caption" role="status">Drawing the map…</p>

  function pick(event) {
    const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(event.currentTarget.getScreenCTM().inverse())
    const [longitude, latitude] = map.unproject([spot.x, spot.y]).map(value => value.toFixed(5))
    setCentre([spot.x, spot.y])
    onPick({ latitude, longitude })
  }

  // Zooming stays on the spot last clicked, or else on the first pin.
  const scale = steps[level]
  const [x, y] = centre ?? (points[0] ? map.project([points[0].lng, points[0].lat]) : [map.width / 2, map.height / 2])
  const view = level === 0 ? `0 0 ${map.width} ${map.height}`
    : `${x - map.width / scale / 2} ${y - map.height / scale / 2} ${map.width / scale} ${map.height / scale}`

  return (
    <div className="luzon-map-frame">
      <svg className={onPick ? 'luzon-map luzon-map-pick' : 'luzon-map'} viewBox={view}
        role="img" aria-label={label} onClick={onPick ? pick : undefined}>
        {map.paths.map(path => <path key={path.code} d={path.d}><title>{path.name}</title></path>)}
        {points.map(point => {
          const [px, py] = map.project([point.lng, point.lat])
          // A share of what is shown, so that a pin keeps its size on screen at every zoom.
          return <circle key={point.id} cx={px} cy={py} r={map.height / scale * 0.018}><title>{point.label}</title></circle>
        })}
      </svg>
      <div className="luzon-map-zoom">
        <button type="button" className="staff-button" aria-label="Zoom in" disabled={level === steps.length - 1} onClick={() => setLevel(level + 1)}>+</button>
        <button type="button" className="staff-button" aria-label="Zoom out" disabled={level === 0} onClick={() => setLevel(level - 1)}>−</button>
      </div>
    </div>
  )
}
