import { useEffect, useRef, type CSSProperties } from 'react'
import { ScrollTrigger, prefersStill } from '@/lib/scroll'
import { ramp, smooth } from '@/venue/script'

const clips = {
  empty: { src: '/video/empty-bowl.mp4', mobile: '/video/empty-bowl-mobile.mp4', poster: '/video/empty-bowl.jpg' },
  full: { src: '/video/full-stand.mp4', mobile: '/video/full-stand-mobile.mp4', poster: '/video/full-stand.jpg' },
}

// Scroll owns the playhead: the empty bowl, then the wipe to a full stand.
export default function Footage() {
  const root = useRef<HTMLElement>(null)
  const empty = useRef<HTMLVideoElement>(null)
  const full = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const section = root.current!, a = empty.current!, b = full.current!
    if (prefersStill()) return
    section.dataset.live = ''
    const small = window.matchMedia('(max-width: 720px)').matches
    let loaded = false, raf = 0, p = 0, active = false
    const load = () => {
      if (loaded) return
      loaded = true
      a.src = small ? clips.empty.mobile : clips.empty.src
      b.src = small ? clips.full.mobile : clips.full.src
      a.load(); b.load()
    }
    const scrub = (video: HTMLVideoElement, t: number) => {
      if (!video.duration || video.seeking) return
      const goal = Math.min(video.duration - 0.05, Math.max(0, t * video.duration))
      if (Math.abs(video.currentTime - goal) > 1 / 48) video.currentTime = video.currentTime + (goal - video.currentTime) * 0.5
    }
    const tick = () => {
      scrub(a, ramp(p, 0.02, 0.5))
      scrub(b, ramp(p, 0.47, 0.98))
      if (active) raf = requestAnimationFrame(tick)
    }
    const set = (name: string, v: number) => section.style.setProperty(name, v.toFixed(4))
    const update = (value: number) => {
      p = value
      set('--grow', smooth(ramp(p, 0.04, 0.36)))
      set('--title', smooth(ramp(p, 0.08, 0.26)))
      set('--wipe', smooth(ramp(p, 0.46, 0.58)))
      const show = (from: number, to: number) => smooth(ramp(p, from, from + 0.05)) * (1 - smooth(ramp(p, to - 0.05, to)))
      set('--c1', show(0.26, 0.47))
      set('--c2', show(0.56, 0.76))
      set('--c3', p > 0.75 ? smooth(ramp(p, 0.76, 0.82)) : 0)
    }
    const trigger = ScrollTrigger.create({
      trigger: section, start: 'top top', end: 'bottom bottom',
      onUpdate: self => update(self.progress), onRefresh: self => update(self.progress),
      onToggle: self => {
        active = self.isActive
        cancelAnimationFrame(raf)
        if (active) { load(); raf = requestAnimationFrame(tick) }
      },
    })
    const near = ScrollTrigger.create({ trigger: section, start: 'top 250%', onEnter: load })
    update(trigger.progress)
    return () => { trigger.kill(); near.kill(); cancelAnimationFrame(raf) }
  }, [])

  return (
    <section id="footage" ref={root} className="footage" aria-labelledby="footage-title" style={{ '--grow': 0 } as CSSProperties}>
      <div className="footage-stage">
        <div className="footage-title">
          <p className="footage-kicker">The real thing</p>
          <h2 id="footage-title">This isn’t a model.</h2>
        </div>
        <div className="footage-window">
          <video ref={empty} className="footage-video" muted playsInline preload="none" poster={clips.empty.poster} aria-label="Drone footage rising over the empty stand of a large stadium" />
          <video ref={full} className="footage-video footage-video--full" muted playsInline preload="none" poster={clips.full.poster} aria-label="A full stand of supporters waving flags before a match" />
          <span className="footage-wipe" aria-hidden="true" />
        </div>
        <p className="footage-caption footage-caption--1">Four hours before kick-off, every seat is empty.</p>
        <p className="footage-caption footage-caption--2">Then this.</p>
        <div className="footage-caption footage-caption--3">
          <p>Somebody opened every gate, ran every kiosk and watched every aisle in between.</p>
          <p className="footage-sign">That’s the shift Concourse schedules.</p>
        </div>
        <p className="footage-credit">
          Footage: Kenan Memorial Stadium by <a href="https://commons.wikimedia.org/wiki/File:UNC_chapel_hill_kenan_football_stadium_aerial.webm">CramBetter.com</a>;
          {' '}Stadio Luigi Ferraris supporters by <a href="https://commons.wikimedia.org/wiki/File:UC_Sampdoria_fans.ogg">Superchilum</a>.
          {' '}<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, trimmed and graded. No affiliation implied.
        </p>
      </div>
    </section>
  )
}
