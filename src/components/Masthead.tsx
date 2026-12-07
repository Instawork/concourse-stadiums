import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { Wordmark } from './Imprint'
import { stadiumEdition } from '@/venues/stadiums'

const links = [
  { href: '#match-day', label: 'Match day' },
  { href: '#footage', label: 'The real thing' },
  { href: '#crews', label: 'The crews' },
] as const

type Section = typeof links[number]['href']

export default function Masthead() {
  const menu = useRef<HTMLDetailsElement>(null)
  const rule = useRef<HTMLDivElement>(null)
  // Undefined for the static edition: don't announce a current location until measured.
  const [active, setActive] = useState<Section | null>()
  const closeMenu = () => { if (menu.current) menu.current.open = false }

  useEffect(() => {
    const fill = rule.current!
    let bands: { href: Section; top: number; bottom: number }[] = []
    let inset = 0, travel = 1, previous: Section | null | undefined
    const sync = () => {
      const scroll = window.scrollY, y = scroll + inset
      const next = bands.find(b => b.top <= y && b.bottom > y)?.href ?? null
      if (next !== previous) { previous = next; setActive(next) }
      fill.style.transform = `scaleX(${Math.max(0, Math.min(1, scroll / travel))})`
    }
    const sections = links.map(({ href }) => ({ href, el: document.querySelector<HTMLElement>(href)! }))
    const measure = () => {
      const root = document.documentElement
      inset = (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0) + 1
      travel = Math.max(1, root.scrollHeight - root.clientHeight)
      bands = sections.map(({ href, el }) => {
        const { top, bottom } = el.getBoundingClientRect()
        return { href, top: top + window.scrollY, bottom: bottom + window.scrollY }
      })
      sync()
    }
    // The pinned scenes expand after hydration. Re-measure on layout changes,
    // never on scroll: the long static and animated editions have different stops.
    const layout = new ResizeObserver(measure)
    layout.observe(document.body)
    for (const { el } of sections) layout.observe(el)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', sync, { passive: true })
    return () => {
      layout.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', sync)
    }
  }, [])

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) closeMenu()
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !menu.current?.open) return
      closeMenu()
      menu.current.querySelector('summary')?.focus()
    }
    const wide = window.matchMedia('(min-width: 52rem)')
    const resetMenu = () => { if (wide.matches) closeMenu() }
    wide.addEventListener('change', resetMenu)
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      wide.removeEventListener('change', resetMenu)
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  const stops = links.map(({ href, label }) => (
    <a key={href} href={href} aria-current={active === href ? 'location' : undefined} onClick={closeMenu}>
      <span className="stop-label">{label}</span>
    </a>
  ))

  return (
    <header className="masthead" data-section={active === null ? 'closing' : active?.slice(1)}>
      <a className="skip" href="#content">Skip to content</a>
      <div className="wrap masthead-inner">
        <div className="masthead-imprint">
          <a href="#top" className="brand-link" aria-label="Concourse, back to top"><Wordmark /></a>
          <span className="masthead-edition">{stadiumEdition.name}</span>
        </div>
        <nav className="desktop-nav" aria-label="Page sections">{stops}</nav>
        <div className="nav-actions">
          <a className="guide-link" href={stadiumEdition.guide}>
            Field guide <span className="guide-arrow"><ArrowUpRight aria-hidden="true" /></span>
          </a>
          <details className="mobile-nav" ref={menu} onBlur={e => {
            if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) closeMenu()
          }}>
            <summary><span>Index</span><Menu aria-hidden="true" /><X aria-hidden="true" /></summary>
            <nav aria-label="Mobile page sections">
              {stops}
              <a className="index-guide" onClick={closeMenu} href="#field-guide">Get the field guide <ArrowUpRight aria-hidden="true" /></a>
            </nav>
          </details>
        </div>
        <div className="reading-track" aria-hidden="true"><div className="reading-rule" ref={rule} /></div>
      </div>
    </header>
  )
}
