import { useEffect, useRef } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Wordmark } from './Imprint'
import { stadiumEdition } from '@/venues/stadiums'
import { gsap, prefersStill } from '@/lib/scroll'

const links = [
  { href: '#match-day', label: 'Match day' },
  { href: '#footage', label: 'The real thing' },
  { href: '#crews', label: 'The crews' },
] as const

export default function Masthead() {
  const menu = useRef<HTMLDetailsElement>(null)
  const rule = useRef<HTMLDivElement>(null)
  const closeMenu = () => { if (menu.current) menu.current.open = false }

  useEffect(() => {
    const tween = gsap.fromTo(rule.current, { scaleX: 0 }, {
      scaleX: 1, ease: 'none',
      scrollTrigger: { trigger: document.documentElement, start: 'top top', end: 'bottom bottom', scrub: prefersStill() ? true : 0.4 },
    })
    return () => { tween.scrollTrigger?.kill(); tween.kill() }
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
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  return (
    <header className="masthead">
      <a className="skip" href="#content">Skip to content</a>
      <div className="wrap masthead-inner">
        <a href="#top" className="brand-link" aria-label="Concourse, back to top"><Wordmark /></a>
        <nav className="desktop-nav" aria-label="Page sections">
          {links.map(link => <a href={link.href} key={link.href}>{link.label}</a>)}
        </nav>
        <div className="nav-actions">
          <Button asChild size="lg" variant="outline">
            <a href={stadiumEdition.guide}>Field guide <ArrowUpRight aria-hidden="true" data-icon="inline-end" /></a>
          </Button>
          <details className="mobile-nav" ref={menu}>
            <summary aria-label="Page navigation"><Menu aria-hidden="true" /><X aria-hidden="true" /></summary>
            <nav aria-label="Mobile page sections">
              {links.map(link => <a onClick={closeMenu} href={link.href} key={link.href}>{link.label}</a>)}
              <a onClick={closeMenu} href="#field-guide">Get the field guide</a>
            </nav>
          </details>
        </div>
      </div>
      <div aria-hidden="true" className="reading-rule" ref={rule} />
    </header>
  )
}
