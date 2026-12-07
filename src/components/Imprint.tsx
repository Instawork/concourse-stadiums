export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 42 36" className={className} aria-hidden="true" fill="none">
      <g stroke="currentColor" strokeWidth="3.8" transform="translate(4 0) skewX(-10)">
        <path d="M37 4H17a14 14 0 1 0 0 28h20" />
        <path d="M33 10H17a8 8 0 1 0 0 16h16" />
        <path d="M29 16H17a2 2 0 1 0 0 4h12" />
      </g>
    </svg>
  )
}

export function Wordmark() {
  return <span className="wordmark"><Mark /><span>Concourse</span></span>
}

// A repeatable printer's ornament, not a credential or a scannable access code.
export function Bars({ className }: { className?: string }) {
  const widths = [2, 1, 3, 1, 1, 4, 2, 1, 3, 2, 1, 1, 4, 1, 3, 2, 2, 1, 3, 1, 1, 2, 4, 1, 3, 1, 2, 3, 1, 1, 2, 4, 2, 1]
  let x = 0
  const bars = widths.map((w, i) => {
    const start = x
    x += w + (i % 5 === 0 ? 2 : 1)
    return <rect key={i} x={start} y="0" width={w} height="20" />
  })
  return <svg className={className} viewBox={`0 0 ${x} 20`} preserveAspectRatio="none" fill="currentColor" aria-hidden="true">{bars}</svg>
}
