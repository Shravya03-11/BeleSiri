interface LogoMarkProps {
  size?: 'compact' | 'hero'
}

/**
 * Standalone BeleSiri botanical emblem & wordmark (no enclosing box or badge).
 */
export function LogoMark({ size = 'compact' }: LogoMarkProps) {
  const isHero = size === 'hero'

  return (
    <div className={`inline-flex items-center ${isHero ? 'flex-col gap-2 text-center' : 'gap-2.5 text-left'}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={isHero ? 'h-16 w-16 sm:h-20 sm:w-20' : 'h-9 w-9 shrink-0'}
        aria-hidden="true"
      >
        {/* Botanical sprout & harvest grain motif */}
        <path
          d="M32 54V22"
          stroke="#1B3B24"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M32 42C19 42 12 33 13 21C24 21 32 29 32 42Z"
          fill="#2F6B3F"
          fillOpacity="0.88"
        />
        <path
          d="M32 34C45 34 52 25 51 13C40 13 32 21 32 34Z"
          fill="#4A895A"
          fillOpacity="0.9"
        />
        <circle cx="32" cy="14" r="4.5" fill="#C9A24D" />
        <path
          d="M17 53C24 49.5 40 49.5 47 53"
          stroke="#B89446"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>

      <div className={isHero ? 'leading-tight' : 'leading-none'}>
        <div
          className={`font-semibold tracking-tight text-[#1B3B24] ${
            isHero ? 'text-3xl sm:text-4xl' : 'text-base'
          }`}
        >
          BeleSiri
        </div>
        <div
          className={`font-kannada font-medium text-[#2F6B3F] ${
            isHero ? 'mt-0.5 text-base sm:text-lg' : 'mt-0.5 text-[11px]'
          }`}
        >
          ಬೆಳೆಸಿರಿ
        </div>
      </div>
    </div>
  )
}
