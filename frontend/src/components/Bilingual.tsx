import { useEffect, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'

interface BilingualProps {
  en: string
  kn: string
  className?: string
  enClassName?: string
  knClassName?: string
  inline?: boolean
}

/**
 * Simultaneous English-first + supporting regional language block (~75% English emphasis,
 * Kannada by default or user-selected Indian language directly below or alongside).
 */
export function Bilingual({
  en,
  kn,
  className = '',
  enClassName = '',
  knClassName = '',
  inline = false,
}: BilingualProps) {
  const { lang, translateSecondary } = useLanguage()
  const secondaryText = translateSecondary(en, kn)

  if (lang === 'en' || !secondaryText) {
    return inline ? (
      <span className={className}>
        <span className={enClassName}>{en}</span>
      </span>
    ) : (
      <span className={`block ${className}`}>
        <span className={`block ${enClassName}`}>{en}</span>
      </span>
    )
  }

  if (inline) {
    return (
      <span className={className}>
        <span className={enClassName}>{en}</span>{' '}
        <span className={`font-kannada text-[0.78em] opacity-85 ${knClassName}`}>
          · {secondaryText}
        </span>
      </span>
    )
  }

  return (
    <span className={`block ${className}`}>
      <span className={`block ${enClassName}`}>{en}</span>
      <span
        className={`font-kannada mt-0.5 block text-[0.76em] leading-snug text-[#46634D] ${knClassName}`}
      >
        {secondaryText}
      </span>
    </span>
  )
}

interface CountUpNumberProps {
  value: number
  prefix?: string
  suffix?: string
  decimals?: number
  className?: string
}

/**
 * Lightweight animated counter respecting reduced motion.
 */
export function CountUpNumber({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
}: CountUpNumberProps) {
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReduced) {
      setDisplay(value)
      return
    }

    const startVal = 0
    const duration = 520
    const startTime = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(startVal + (value - startVal) * eased)
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        setDisplay(value)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [value])

  const formatted =
    decimals > 0
      ? display.toLocaleString('en-IN', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : Math.round(display).toLocaleString('en-IN')

  return (
    <span className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  )
}
