export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill="#0e5a73" />
      <path d="M14 16h36a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H30l-10 8v-8h-6a4 4 0 0 1-4-4V20a4 4 0 0 1 4-4z" fill="#f7f6f2" />
      <path d="m32 20.5 3.1 6.3 6.9 1-5 4.9 1.2 6.9-6.2-3.3-6.2 3.3 1.2-6.9-5-4.9 6.9-1z" fill="#f2b01e" stroke="#8a5a00" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  )
}

/** Star rating with the number written out, so the stars are never the only signal. */
export function Stars({ n, label = true }: { n: number; label?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="stars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <svg key={i} viewBox="0 0 20 20"><path className={i <= n ? "star-on" : "star-off"} d="m10 1.8 2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.6-5 2.6 1-5.6-4.1-3.9 5.6-.8z" /></svg>
        ))}
      </span>
      {label ? <span className="small tabular">{n} of 5</span> : <span className="sr-only">{n} of 5 stars</span>}
    </span>
  )
}
