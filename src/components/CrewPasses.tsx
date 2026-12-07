import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { crews, type Crew } from '@/venues/stadiums'
import { Lanyards } from '@/lib/lanyard'
import { Bars, Mark } from './Imprint'

type CrewId = Crew['id']

// The button is named by the pass title alone; the rest of the card is print.
function Credential({ crew }: { crew: Crew }) {
  return (
    <span className="credential" data-crew={crew.id}>
      <span className="pass-clip" aria-hidden="true" />
      <span className="pass-slot" />
      <span className="pass-head" aria-hidden="true"><Mark /><span>Staff access</span></span>
      <span className="pass-art">
        <img src={`/crew/${crew.id}.svg`} width="400" height="320" alt="" loading="lazy" decoding="async" draggable={false} />
      </span>
      <span className="pass-title">{crew.pass}<span className="sr-only"> pass</span></span>
      <span className="pass-line" aria-hidden="true"><span>{crew.zone}</span><b>{crew.code}</b></span>
      <span className="pass-tear" aria-hidden="true"><Bars /><span>{`CNC / ${crew.series}`}</span></span>
    </span>
  )
}

export default function CrewPasses() {
  const [selected, setSelected] = useState<CrewId>(crews[0].id)
  const stage = useRef<HTMLDivElement>(null)
  const badges = useRef<(HTMLButtonElement | null)[]>([])
  const straps = useRef<(SVGPathElement | null)[]>([])
  const weaves = useRef<(SVGPathElement | null)[]>([])
  const sim = useRef<Lanyards | null>(null)
  const wake = useRef<() => void>(() => {})

  useEffect(() => {
    const view = stage.current!
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rig = new Lanyards(crews.length)
    sim.current = rig
    view.dataset.live = ''
    let raf = 0, still = 0, running = false, dropped = false, last = 0, visible = false
    let badgeW = 0

    const measure = (drop: boolean) => {
      const box = view.getBoundingClientRect(), first = badges.current[0]!
      badgeW = first.offsetWidth
      const badgeH = first.offsetHeight, roomy = box.width > badgeW * 3.3
      const spread = roomy ? [0.2, 0.5, 0.8] : [0.24, 0.5, 0.76]
      const rope = Math.max(70, Math.min(230, box.height * 0.24))
      // Too narrow to hang side by side: the middle pass drops below its neighbours.
      const ropes = roomy ? [rope, rope, rope] : [rope, rope + badgeH * 0.55, rope]
      rig.setLayout({ width: box.width, height: box.height, badgeW, badgeH, anchors: spread.map(f => f * box.width), ropes }, drop)
    }

    const draw = () => {
      for (let b = 0; b < crews.length; b++) {
        const o = b * Lanyards.per
        let d = `M ${rig.x[o].toFixed(1)} ${rig.y[o].toFixed(1)}`
        for (let i = 1; i <= Lanyards.links; i++) d += ` L ${rig.x[o + i].toFixed(1)} ${rig.y[o + i].toFixed(1)}`
        straps.current[b]?.setAttribute('d', d)
        weaves.current[b]?.setAttribute('d', d)
        const end = rig.ropeEnd(b), foot = rig.foot(b)
        const angle = Math.atan2(rig.y[foot] - rig.y[end], rig.x[foot] - rig.x[end]) - Math.PI / 2
        const el = badges.current[b]
        if (el) el.style.transform = `translate3d(${(rig.x[end] - badgeW / 2).toFixed(1)}px, ${rig.y[end].toFixed(1)}px, 0) rotate(${angle.toFixed(4)}rad)`
      }
    }

    const frame = (now: number) => {
      const dt = Math.min(1 / 30, (now - (last || now)) / 1000 || 1 / 60); last = now
      const steps = Math.max(1, Math.round(dt / (1 / 120)))
      let motion = 0
      for (let s = 0; s < steps; s++) motion = Math.max(motion, rig.step(dt / steps))
      draw()
      still = motion < 0.015 && rig.grabbed < 0 ? still + 1 : 0
      if (still > 90 || !visible) { running = false; last = 0; return }
      raf = requestAnimationFrame(frame)
    }
    const run = () => { still = 0; if (!running && visible) { running = true; raf = requestAnimationFrame(frame) } }
    wake.current = run

    measure(false); draw()
    const resize = new ResizeObserver(() => { measure(false); draw(); run() })
    resize.observe(view)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !dropped) { dropped = true; measure(true) }
      if (visible) run()
    }, { threshold: 0.15 })
    observer.observe(view)

    // Grab anywhere on a badge; a press that never travels is a selection.
    let press: { b: number; x: number; y: number; moved: boolean; id: number } | null = null
    const local = (e: PointerEvent) => {
      const box = view.getBoundingClientRect()
      return { x: e.clientX - box.left, y: e.clientY - box.top }
    }
    const down = (e: PointerEvent) => {
      const b = badges.current.findIndex(el => el?.contains(e.target as Node))
      if (b < 0 || e.button > 0) return
      const p = local(e)
      press = { b, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }
      badges.current[b]!.setPointerCapture(e.pointerId)
      const c = rig.centre(b)
      grabOffset = { x: rig.x[c] - p.x, y: rig.y[c] - p.y }
      rig.grab(b, p.x + grabOffset.x, p.y + grabOffset.y)
      view.dataset.holding = String(b)
      run()
    }
    let grabOffset = { x: 0, y: 0 }
    const move = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press.moved = true
      const p = local(e)
      rig.drag(p.x + grabOffset.x, p.y + grabOffset.y)
    }
    const up = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return
      rig.release()
      delete view.dataset.holding
      if (!press.moved) {
        setSelected(crews[press.b].id)
        rig.kick(press.b, (Math.random() - 0.5) * 6, -4)
      }
      press = null
      run()
    }
    view.addEventListener('pointerdown', down)
    view.addEventListener('pointermove', move)
    view.addEventListener('pointerup', up)
    view.addEventListener('pointercancel', up)
    return () => {
      cancelAnimationFrame(raf); resize.disconnect(); observer.disconnect()
      view.removeEventListener('pointerdown', down)
      view.removeEventListener('pointermove', move)
      view.removeEventListener('pointerup', up)
      view.removeEventListener('pointercancel', up)
      sim.current = null
    }
  }, [])

  const choose = (b: number) => {
    setSelected(crews[b].id)
    sim.current?.kick(b, 9 * (b === 1 ? 1 : -1), -6)
    wake.current()
  }
  const crew = crews.find(c => c.id === selected)!

  return (
    <section id="crews" className="crew-section" aria-labelledby="crew-title">
      <div className="wrap crew-lead">
        <h2 id="crew-title">Every post has a person.</h2>
        <p className="crew-intro">Grab a pass and throw it around. Tap one to read that crew’s match-day brief.</p>
      </div>
      <div className="lanyard-stage" ref={stage}>
        <span aria-hidden="true" className="board-folio">{crew.series}</span>
        <svg className="lanyard-straps" aria-hidden="true">
          {crews.map((c, b) => (
            <g key={c.id}>
              <path className="strap" ref={el => { straps.current[b] = el }} />
              <path className="weave" ref={el => { weaves.current[b] = el }} />
            </g>
          ))}
        </svg>
        {crews.map((c, b) => (
          <button
            type="button" className="badge" key={c.id} ref={el => { badges.current[b] = el }}
            aria-pressed={selected === c.id} onClick={e => { if (e.detail === 0 || !sim.current) choose(b) }}
            style={{ '--slot': b } as CSSProperties}
          >
            <span className="badge-strap" aria-hidden="true" />
            <Credential crew={c} />
          </button>
        ))}
      </div>
      <div className="wrap crew-brief" aria-live="polite">
        <span className="crew-index">{crew.series} / 03</span>
        <h3>{crew.name}</h3>
        <p>{crew.text}</p>
      </div>
    </section>
  )
}
