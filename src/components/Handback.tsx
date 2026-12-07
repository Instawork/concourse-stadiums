import { useEffect, useRef } from 'react'
import { Mark } from './Imprint'
import { gsap, prefersStill } from '@/lib/scroll'

// One illustrative same-day shift, expressed in minutes from midnight.
const shift = { start: 14 * 60, plannedFinish: 22 * 60, actualFinish: 22 * 60 + 30, unpaidBreak: 30 }
const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
const paid = shift.actualFinish - shift.start - shift.unpaidBreak

export default function Handback() {
  const ref = useRef<HTMLElement>(null)
  const slip = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (prefersStill()) return
    const tween = gsap.fromTo(slip.current, { y: -52 }, {
      y: 0, ease: 'none',
      scrollTrigger: { trigger: ref.current, start: 'top bottom', end: 'center 62%', scrub: 0.6 },
    })
    return () => { tween.scrollTrigger?.kill(); tween.kill() }
  }, [])

  return (
    <section className="handback" ref={ref} aria-labelledby="handback-title">
      <div className="wrap handback-spread">
        <div className="handback-copy">
          <h2 id="handback-title">Count the shift,<br />{' '}not just the seats.</h2>
          <p>Compare clocked time with the roster before approving hours for payroll.</p>
        </div>
        <div className="slip-pocket">
          <div className="slip-mouth" aria-hidden="true" />
          <div className="slip-mask">
            <div className="shift-slip" ref={slip}>
              <p className="slip-heading"><Mark /><span>Sample return / <span className="slip-phrase">South stand</span></span></p>
              <h3>{shift.actualFinish - shift.plannedFinish} min <span className="slip-phrase">past roster</span></h3>
              <dl className="shift-lines">
                <div><dt>Scheduled</dt><dd>{clock(shift.start)}–{clock(shift.plannedFinish)}</dd></div>
                <div><dt>Clocked</dt><dd>{clock(shift.start)}–{clock(shift.actualFinish)}</dd></div>
                <div><dt>Unpaid break</dt><dd>{shift.unpaidBreak} min</dd></div>
                <div className="shift-total"><dt>Paid time</dt><dd>{Math.floor(paid / 60)} h {String(paid % 60).padStart(2, '0')}</dd></div>
              </dl>
              <p className="slip-note">Lead’s note: final aisle sweep.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
