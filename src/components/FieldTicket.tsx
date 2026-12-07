import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowUpRight, Download, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { stadiumEdition } from '@/venues/stadiums'
import { Bars, Mark, Wordmark } from './Imprint'

const TEAR = 110

export function FieldTicket() {
  const stub = useRef<HTMLButtonElement>(null)
  const file = useRef<HTMLAnchorElement>(null)
  const [torn, setTorn] = useState(false)
  const [status, setStatus] = useState('')
  const tearRef = useRef<(vx: number, vy: number) => void>(() => {})

  useEffect(() => {
    const el = stub.current!
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let press: { x: number; y: number; id: number; t: number; vx: number; vy: number; lx: number; ly: number } | null = null
    let gone = false

    const tear = (vx: number, vy: number) => {
      if (gone) return
      gone = true
      press = null
      setTorn(true)
      setStatus('Your copy is downloading.')
      file.current?.click()
      if (still) { el.style.opacity = '0'; return }
      // Free flight: gravity, spin, one bounce off the bottom of the section.
      const section = el.closest('section')!.getBoundingClientRect(), box = el.getBoundingClientRect()
      const floor = section.bottom - box.bottom - 8
      const start = el.style.transform.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0]
      let x = start[0] ?? 0, y = start[1] ?? 0, r = start[2] ?? 0, vr = vx * 0.08 + 220
      let last = performance.now(), bounced = false, age = 0
      el.classList.add('is-flying')
      const fly = (now: number) => {
        const dt = Math.min(0.033, (now - last) / 1000); last = now; age += dt
        vy += 2600 * dt; x += vx * dt; y += vy * dt; r += vr * dt
        if (y > floor && !bounced) { y = floor; vy = -vy * 0.38; vx *= 0.6; vr *= -0.5; bounced = true }
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg)`
        el.style.opacity = String(Math.max(0, 1 - Math.max(0, age - 0.9) * 2.5))
        if (age < 1.4) raf = requestAnimationFrame(fly)
      }
      raf = requestAnimationFrame(fly)
    }
    tearRef.current = tear

    const down = (e: PointerEvent) => {
      if (gone || e.button > 0) return
      press = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), vx: 0, vy: 0, lx: 0, ly: 0 }
      el.setPointerCapture(e.pointerId)
      el.classList.add('is-pulling')
    }
    const move = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return
      const dx = e.clientX - press.x, dy = e.clientY - press.y
      const now = performance.now(), dt = Math.max(1, now - press.t) / 1000
      press.vx = press.vx * 0.6 + ((dx - press.lx) / dt) * 0.4
      press.vy = press.vy * 0.6 + ((dy - press.ly) / dt) * 0.4
      press.lx = dx; press.ly = dy; press.t = now
      const pull = Math.hypot(dx, dy)
      // Paper resists until the perforation gives.
      const give = pull / (1 + pull / 160)
      const k = pull ? give / pull : 0
      el.style.transform = `translate(${(dx * k).toFixed(1)}px, ${(dy * k).toFixed(1)}px) rotate(${(dx * k * 0.06 + dy * k * 0.04).toFixed(2)}deg)`
      el.style.setProperty('--strain', Math.min(1, pull / TEAR).toFixed(3))
      if (pull > TEAR) tear(Math.max(400, press.vx), Math.min(-600, press.vy))
    }
    const up = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return
      press = null
      el.classList.remove('is-pulling')
      el.style.transform = ''
      el.style.setProperty('--strain', '0')
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    const reset = () => { gone = false }
    el.addEventListener('ticket:reset', reset)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('ticket:reset', reset)
    }
  }, [])

  const reattach = () => {
    const el = stub.current!
    el.classList.remove('is-flying', 'is-pulling')
    el.style.transform = ''; el.style.opacity = ''
    el.dispatchEvent(new Event('ticket:reset'))
    setTorn(false); setStatus('')
    el.classList.add('is-back')
    window.setTimeout(() => el.classList.remove('is-back'), 700)
  }

  return (
    <section id="field-guide" className="guide-section wrap" aria-labelledby="guide-title">
      <div className={`field-ticket${torn ? ' is-torn' : ''}`}>
        <div className="ticket-main">
          <div className="ticket-imprint"><Mark /><span>Concourse field series</span></div>
          <h2 id="guide-title">Take the field guide.</h2>
          <p>A printable call sheet, relief planner and closeout checklist. Take a copy to your next crew briefing.</p>
          <div className="guide-actions">
            <Button asChild size="lg"><a href={stadiumEdition.pdf} download="Concourse-stadium-field-guide.pdf">Download PDF <Download data-icon="inline-end" aria-hidden="true" /></a></Button>
            <a className="text-link" href={stadiumEdition.guide}>Read online <ArrowUpRight aria-hidden="true" /></a>
          </div>
          <p className="ticket-status" aria-live="polite">
            {status}
            {torn && <button type="button" className="ticket-reset" onClick={reattach}><RotateCcw aria-hidden="true" />Reset ticket</button>}
          </p>
        </div>
        <button type="button" ref={stub} className="ticket-stub"
          onClick={e => { if (e.detail === 0) tearRef.current(700, -900) }} disabled={torn}>
          <span className="stub-face" aria-hidden="true">
            <span>Venue edition</span><strong>01</strong><Bars /><span>Stadiums</span>
          </span>
          <span className="stub-hint">Tear to download<span className="sr-only"> the field guide</span></span>
        </button>
        <a ref={file} href={stadiumEdition.pdf} download="Concourse-stadium-field-guide.pdf" hidden tabIndex={-1} aria-hidden="true">Field guide PDF</a>
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <a href="#top" className="brand-link" aria-label="Concourse, back to top"><Wordmark /></a>
        <p>Workforce systems for venues.</p>
        <a href="#top" className="text-link">Back to top <ArrowUp aria-hidden="true" /></a>
      </div>
      <p className="wrap footer-credits">
        Stadium footage from Wikimedia Commons under CC BY 4.0 — see <a href="/video/CREDITS.txt">video credits</a> and <a href="/design-credits.txt">design credits</a>.
      </p>
    </footer>
  )
}
