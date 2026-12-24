// What both plant editors (preview and API) share, apart from the components.
import { createContext, useEffect, useRef, useState } from 'react'
import { sections } from './oleander'

export const EditorLocked = createContext(false)

export const parts = ['Leaf', 'Fruit', 'Flower', 'Seed', 'Bark', 'Root', 'Stem', 'Whole plant']

export function focusHeading(event, headingId) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  window.history.replaceState(window.history.state, '', event.currentTarget.hash)
  requestAnimationFrame(() => {
    const heading = document.getElementById(headingId)
    heading?.focus({ preventScroll: true })
    heading?.closest('section')?.scrollIntoView({ block: 'start' })
  })
}

// The section in view, for the side list. A chosen section stays marked until the reader scrolls.
export function useActiveSection() {
  const [section, setSection] = useState('basic')
  const selectedByLink = useRef(false)

  useEffect(() => {
    let frame = 0
    const updateActiveSection = () => {
      frame = 0
      if (selectedByLink.current) return
      const breadcrumb = document.querySelector('.staff-breadcrumb')
      const threshold = Math.max(0, breadcrumb?.getBoundingClientRect().bottom ?? 0) + 30
      const nodes = sections.map(([id]) => document.getElementById(id)).filter(Boolean)
      if (!nodes.length) return
      let active = nodes[0]
      for (const node of nodes) {
        if (node.getBoundingClientRect().top <= threshold) active = node
        else break
      }
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      if (atBottom && nodes[nodes.length - 1].getBoundingClientRect().top < window.innerHeight) active = nodes[nodes.length - 1]
      setSection(current => current === active.id ? current : active.id)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(updateActiveSection)
    }
    const resumeTracking = () => { selectedByLink.current = false; schedule() }
    const observer = new ResizeObserver(schedule)
    const content = document.querySelector('.staff-editor-sections')
    if (content) observer.observe(content)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('wheel', resumeTracking, { passive: true })
    window.addEventListener('touchmove', resumeTracking, { passive: true })
    window.addEventListener('keydown', resumeTracking)
    window.addEventListener('pointerdown', resumeTracking)
    schedule()
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('wheel', resumeTracking)
      window.removeEventListener('touchmove', resumeTracking)
      window.removeEventListener('keydown', resumeTracking)
      window.removeEventListener('pointerdown', resumeTracking)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  function choose(id) {
    selectedByLink.current = true
    setSection(id)
  }
  return [section, choose]
}
