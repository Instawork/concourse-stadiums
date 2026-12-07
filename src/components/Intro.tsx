import { useEffect, useRef, useState } from 'react'
import { Mark } from './Imprint'

// The turnstile count: holds the first frame until the ground has been drawn,
// then the two halves of the gate swing out of the way.
export default function Intro() {
  const count = useRef<HTMLSpanElement>(null)
  const [state, setState] = useState<'counting' | 'open' | 'gone'>('counting')

  useEffect(() => {
    const root = document.documentElement
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { root.classList.add('is-open'); return }
    let ready = false, shown = 0, raf = 0, opened = false
    const start = performance.now()
    const done = () => { ready = true }
    window.addEventListener('stadium:ready', done, { once: true })
    const timeout = window.setTimeout(done, 4500)
    const tick = (now: number) => {
      const elapsed = now - start
      // Count steadily to 86 while loading, then sprint the rest once ready.
      const goal = ready && elapsed > 900 ? 100 : Math.min(86, elapsed / 14)
      shown += (goal - shown) * (ready ? 0.2 : 0.08)
      if (count.current) count.current.textContent = String(Math.round(shown)).padStart(3, '0')
      if (shown > 99.4 && !opened) {
        opened = true
        root.classList.add('is-open')
        setState('open')
        window.setTimeout(() => setState('gone'), 1300)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); window.clearTimeout(timeout); window.removeEventListener('stadium:ready', done) }
  }, [])

  if (state === 'gone') return null
  return (
    <div className="intro" data-state={state} aria-hidden="true">
      <div className="intro-half intro-half--top" />
      <div className="intro-half intro-half--bottom" />
      <div className="intro-count">
        <Mark />
        <span className="intro-label">Turnstile count</span>
        <span className="intro-number" ref={count}>000</span>
      </div>
    </div>
  )
}
