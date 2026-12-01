interface LogoMarkProps {
  size?: 'compact' | 'hero'
}

/**
 * Renders the existing BeleSiri logo image directly as an unboxed sticker-style asset
 * with zero enclosing card, border, or rectangular frame.
 */
export function LogoMark({ size = 'compact' }: LogoMarkProps) {
  const isHero = size === 'hero'

  return (
    <img
      src="/belesiri-logo.jpg"
      alt="BeleSiri — ಬೆಳೆಸಿರಿ"
      className={`select-none object-contain transition-transform duration-300 ${
        isHero
          ? 'h-36 w-auto sm:h-48 drop-shadow-[0_14px_30px_rgba(27,59,36,0.22)]'
          : 'h-11 w-auto sm:h-12 drop-shadow-[0_4px_12px_rgba(27,59,36,0.16)]'
      }`}
      style={{
        maskImage:
          'radial-gradient(ellipse 92% 90% at 50% 50%, #000 70%, transparent 100%)',
        WebkitMaskImage:
          'radial-gradient(ellipse 92% 90% at 50% 50%, #000 70%, transparent 100%)',
      }}
    />
  )
}
