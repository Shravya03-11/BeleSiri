interface LogoMarkProps {
  size?: 'compact' | 'hero'
}

/**
 * Standalone BeleSiri logo rendered directly against the page background
 * with no container, card, border, shadow, or frame.
 */
export function LogoMark({ size = 'compact' }: LogoMarkProps) {
  const isHero = size === 'hero'

  return (
    <img
      src="/belesiri-logo.png"
      alt="BeleSiri — ಬೆಳೆಸಿರಿ"
      className={`select-none object-contain transition-transform duration-300 ${
        isHero ? 'h-44 w-auto sm:h-52' : 'h-11 w-auto sm:h-12'
      }`}
    />
  )
}
