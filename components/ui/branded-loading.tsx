// The app's own loading screen — small and quiet on purpose: a thin pulse-line, not a device on the
// page. The animation loop itself lives in app/globals.css (.enc-pulse-sweep) alongside the app's other
// small looping animations (enc-live, enc-breathe).

interface BrandedLoadingProps {
  label?: string
}

const UNIT = "M0,12 L14,12 L18,5 L22,19 L26,12 L60,12"

export function BrandedLoading({ label = "Loading…" }: BrandedLoadingProps) {
  return (
    <div role="status" className="flex min-h-screen min-h-dvh flex-col items-center justify-center bg-enc-desk text-enc-ink">
      <img src="/medikarya.svg" width="68" height="68" alt="" />
      <p className="mb-5 mt-2 text-[24px] font-semibold tracking-tight">MediKarya</p>
      <svg aria-hidden="true" width="120" height="24" viewBox="0 0 120 24" className="overflow-hidden text-brand-600 dark:text-brand-400">
        <g className="enc-pulse-sweep">
          <path d={UNIT} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d={UNIT} transform="translate(60 0)" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d={UNIT} transform="translate(120 0)" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
      <p className="mt-1.5 text-[13px] text-enc-ink-2">{label}</p>
    </div>
  )
}
