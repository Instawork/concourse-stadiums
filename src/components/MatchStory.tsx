import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { calls, stadiumEdition } from '@/venues/stadiums'
import { chapterAt, chapters, clockAt, ramp, smooth, type ChapterId } from '@/venue/script'
import type { AnchorKey, MatchDay } from '@/venue/matchday'
import { ScrollTrigger, prefersStill, scrollToY } from '@/lib/scroll'

const LENGTH = 9 // viewport heights of scroll for the whole day

type Copy = { id: ChapterId; kicker: string; title: string; body?: string; place: 'left' | 'right' | 'low' | 'centre' }

const call = (id: (typeof calls)[number]['id']) => calls.find(c => c.id === id)!

const story: Copy[] = [
  { id: 'crew', kicker: 'Crew call · T−4 h', title: 'Every post filled before the gates open.', body: call('crew-call').body, place: 'left' },
  { id: 'gates', kicker: 'Gates open · T−90 min', title: call('gates-open').headline, body: call('gates-open').body, place: 'right' },
  { id: 'kickoff', kicker: 'Kick-off', title: 'Lights on. Every aisle watched.', body: 'Stewards hold their sections while the bowl fills. Leads see who has checked in, who is running late, and where a floater can go.', place: 'low' },
  { id: 'halftime', kicker: 'Half-time · T+45 min', title: 'Breaks, without the gaps.', body: call('half-time').body, place: 'right' },
  { id: 'fulltime', kicker: 'Full time · Post-match', title: call('last-out').headline, body: call('last-out').body, place: 'left' },
  { id: 'close', kicker: 'Last out', title: 'Behind every roar, a crew.', place: 'centre' },
]

const callouts: { key: AnchorKey; label: string; chapter: ChapterId }[] = [
  { key: 'checkin', label: 'Staff check-in', chapter: 'crew' },
  { key: 'gate', label: 'Gate 11 · entry crew', chapter: 'gates' },
  { key: 'access', label: 'Accessible entrance · staffed', chapter: 'gates' },
  { key: 'aisle', label: 'Aisle steward · on post', chapter: 'kickoff' },
  { key: 'relief', label: 'Relief runner · arriving', chapter: 'halftime' },
  { key: 'checkin', label: 'Breaks · crew room', chapter: 'halftime' },
  { key: 'handback', label: 'North stand · handed back', chapter: 'fulltime' },
]

const range = (id: ChapterId) => chapters.find(c => c.id === id)!

function Words({ text, start = 0 }: { text: string; start?: number }) {
  return text.split(' ').map((word, i) => (
    <Fragment key={`${word}-${i}`}>
      <span className="word" style={{ '--i': i + start } as CSSProperties}>{word}</span>{' '}
    </Fragment>
  ))
}

export default function MatchStory() {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const clock = useRef<HTMLSpanElement>(null)
  const phase = useRef<HTMLSpanElement>(null)
  const engine = useRef<MatchDay | null>(null)
  const [drawn, setDrawn] = useState(false)
  const [dropped, setDropped] = useState(0)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    const section = root.current!, view = stage.current!, surface = canvas.current!
    section.dataset.live = ''
    const still = prefersStill()
    let disposed = false, progress = 0

    const sections = Array.from(section.querySelectorAll<HTMLElement>('[data-chapter]'))
    const update = (p: number) => {
      progress = p
      section.style.setProperty('--p', p.toFixed(4))
      for (const el of sections) {
        const c = range(el.dataset.chapter as ChapterId)
        const first = c.from === 0, final = c.to === 1
        const enter = first ? 1 : smooth(ramp(p, c.from, c.from + 0.035))
        const exit = final ? 0 : smooth(ramp(p, c.to - 0.03, c.to))
        el.style.setProperty('--show', (enter * (1 - exit)).toFixed(3))
        el.style.setProperty('--leave', exit.toFixed(3))
        if (first) el.style.setProperty('--burst', smooth(ramp(p, 0.015, 0.1)).toFixed(3))
      }
      const now = clockAt(p)
      if (clock.current && clock.current.textContent !== now.reading) clock.current.textContent = now.reading
      if (phase.current && phase.current.textContent !== now.phase) phase.current.textContent = now.phase
      const current = chapterAt(p)
      if (section.dataset.tone !== current.tone) section.dataset.tone = current.tone
      if (section.dataset.now !== current.id) {
        section.dataset.now = current.id
        section.dataset.side = story.find(c => c.id === current.id)?.place ?? 'low'
      }
      engine.current?.setProgress(p)
    }

    const trigger = ScrollTrigger.create({
      trigger: section, start: 'top top', end: 'bottom bottom',
      onUpdate: self => update(self.progress),
      onRefresh: self => update(self.progress),
    })
    update(trigger.progress)

    let observer: IntersectionObserver | undefined, resize: ResizeObserver | undefined
    const light = window.matchMedia('(max-width: 720px), (pointer: coarse)').matches
    import('@/venue/matchday').then(({ createMatchDay }) => {
      if (disposed) return
      try {
        const day = createMatchDay(surface, view, { still, light })
        engine.current = day
        const fit = () => {
          const box = view.getBoundingClientRect()
          day.resize(box.width, box.height, Math.min(window.devicePixelRatio || 1, light ? 1.5 : 2))
        }
        fit()
        resize = new ResizeObserver(fit); resize.observe(view)
        observer = new IntersectionObserver(([entry]) => day.setActive(entry.isIntersecting))
        observer.observe(section)
        day.setAnchors(Array.from(section.querySelectorAll<HTMLElement>('[data-anchor]')).map(el => {
          const c = range(el.dataset.when as ChapterId)
          return { el, key: el.dataset.anchor as AnchorKey, from: c.from + 0.02, to: c.to - 0.01 }
        }))
        day.setProgress(progress)
        surface.addEventListener('webglcontextlost', () => setDrawn(false))
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (disposed) return
          setDrawn(true)
          window.dispatchEvent(new CustomEvent('stadium:ready'))
        }))
      } catch {
        window.dispatchEvent(new CustomEvent('stadium:ready'))
      }
    }).catch(() => window.dispatchEvent(new CustomEvent('stadium:ready')))

    return () => {
      disposed = true
      trigger.kill(); observer?.disconnect(); resize?.disconnect()
      engine.current?.dispose(); engine.current = null
    }
  }, [])

  // Dragging orbits the ground; a still tap drops another steward into it.
  useEffect(() => {
    const view = stage.current!
    let down: { x: number; y: number; moved: boolean } | null = null
    const move = (e: PointerEvent) => {
      const box = view.getBoundingClientRect()
      if (e.pointerType === 'mouse') {
        engine.current?.look(((e.clientX - box.left) / box.width) * 2 - 1, ((e.clientY - box.top) / box.height) * 2 - 1)
      }
      if (!down) return
      const dx = e.clientX - down.x
      if (Math.abs(dx) > 6 || Math.abs(e.clientY - down.y) > 6) down.moved = true
      if (down.moved) { engine.current?.drag(dx * 0.006); down.x = e.clientX; down.y = e.clientY }
    }
    const press = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('a, button')) return
      down = { x: e.clientX, y: e.clientY, moved: false }
    }
    const lift = (e: PointerEvent) => {
      if (!down) return
      engine.current?.release()
      if (!down.moved && engine.current?.drop(e.clientX, e.clientY, view.getBoundingClientRect())) {
        setDropped(n => n + 1); setTouched(true)
      } else if (down.moved) setTouched(true)
      down = null
    }
    view.addEventListener('pointermove', move)
    view.addEventListener('pointerdown', press)
    window.addEventListener('pointerup', lift)
    return () => {
      view.removeEventListener('pointermove', move)
      view.removeEventListener('pointerdown', press)
      window.removeEventListener('pointerup', lift)
    }
  }, [])

  const jump = (id: ChapterId) => {
    const section = root.current!
    const c = range(id), travel = section.offsetHeight - window.innerHeight
    scrollToY(section.offsetTop + travel * (id === 'open' ? 0 : c.from + 0.04))
  }

  return (
    <section
      id="match-day" ref={root} className="story" data-drawn={drawn || undefined}
      data-tone="night" aria-label="A match day at the stadium" style={{ '--length': LENGTH } as CSSProperties}
    >
      <div className="story-stage" ref={stage}>
        <div className="story-sky" aria-hidden="true" />
        <img className="story-poster" src="/stadium/ground-00.webp" alt="" width={1584} height={960} />
        <canvas className="story-canvas" ref={canvas} aria-hidden="true" />
        <div className="story-vignette" aria-hidden="true" />

        <div className="story-callouts" aria-hidden="true">
          {callouts.map(c => (
            <span className="callout" data-anchor={c.key} data-when={c.chapter} key={`${c.key}-${c.chapter}`}>
              <i /><b>{c.label}</b>
            </span>
          ))}
        </div>

        <div className="story-copy">
          <header className="chapter chapter--open" data-chapter="open">
            <h1 className="roar" aria-label="Behind the roar.">
              {['Behind', 'the', 'roar.'].map((word, w, all) => {
                const before = all.slice(0, w).join('').length
                return (
                  <span className="roar-word" aria-hidden="true" key={word}>
                    {word.split('').map((ch, j) => {
                      const i = before + j
                      return (
                        <span className="roar-char" style={{ '--i': i, '--x': i - 6.5, '--r': ((i * 37) % 11) - 5 } as CSSProperties} key={j}>{ch}</span>
                      )
                    })}
                  </span>
                )
              })}
            </h1>
            <p className="chapter-deck">One workforce system for stadiums. Schedule the crew, cover the gates, and reconcile the hours.</p>
            <div className="chapter-actions">
              <Button size="lg" className="cta-primary" onClick={() => jump('crew')}>
                Start the match day <ArrowDown aria-hidden="true" data-icon="inline-end" />
              </Button>
              <Button asChild size="lg" variant="ghost" className="cta-quiet">
                <a href={stadiumEdition.guide}>Field guide <ArrowUpRight aria-hidden="true" data-icon="inline-end" /></a>
              </Button>
            </div>
          </header>

          {story.map(c => (
            <article className={`chapter chapter--${c.place}`} data-chapter={c.id} key={c.id}>
              <p className="chapter-kicker">{c.kicker}</p>
              <h2 className="chapter-title"><Words text={c.title} /></h2>
              {c.body && <p className="chapter-body">{c.body}</p>}
              {c.id === 'close' && (
                <p className="chapter-next">Now the real thing <ArrowDown aria-hidden="true" /></p>
              )}
            </article>
          ))}
        </div>

        <div className="story-hud" aria-hidden="true">
          <div className="hud-clock">
            <span className="hud-phase" ref={phase}>Before kick-off</span>
            <span className="hud-reading" ref={clock}>T−5:00</span>
          </div>
          <div className="hud-rail">
            <span className="hud-fill" />
          </div>
        </div>
        <nav className="story-index" aria-label="Match day chapters">
          {([['crew', 'Crew call'], ['gates', 'Gates'], ['kickoff', 'Kick-off'], ['halftime', 'Half-time'], ['fulltime', 'Full time']] as const).map(([id, label]) => (
            <button type="button" key={id} onClick={() => jump(id)} data-for={id}>
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <p className={`story-hint${touched ? ' is-quiet' : ''}`} aria-hidden="true">
          {dropped > 0 ? `${dropped} more on the crew. Keep going.` : 'Drag to look around · tap the ground to drop a steward'}
        </p>
      </div>
    </section>
  )
}
