import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

let lenis: Lenis | null = null

export const prefersStill = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function startSmoothScroll() {
  if (lenis || prefersStill()) return lenis
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, anchors: true, autoRaf: false })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return lenis
}

function tick(time: number) { lenis?.raf(time * 1000) }

export function stopSmoothScroll() {
  gsap.ticker.remove(tick)
  lenis?.destroy(); lenis = null
}

export function scrollToY(y: number) {
  if (lenis) lenis.scrollTo(y, { duration: 1.8 })
  else window.scrollTo({ top: y, behavior: prefersStill() ? 'auto' : 'smooth' })
}

export { gsap, ScrollTrigger }
