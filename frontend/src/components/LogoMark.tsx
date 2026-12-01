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
      src="/belesiri-logo.jpg"
      alt="BeleSiri — ಬೆಳೆಸಿರಿ"
      className={`select-none object-contain transition-transform duration-300 ${
        isHero ? 'h-36 w-auto sm:h-48' : 'h-10 w-auto sm:h-12'
      }`}
      style={{
        maskImage:
          'radial-gradient(ellipse 90% 88% at 50% 50%, #000 66%, transparent 100%)',
        WebkitMaskImage:
          'radial-gradient(ellipse 90% 88% at 50% 50%, #000 66%, transparent 100%)',
      }}
    />
  )
}
