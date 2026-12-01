import { ArrowLeft } from 'lucide-react'
import { LogoMark } from './LogoMark'

export type UserRole = 'landing' | 'farmer' | 'buyer'

interface BrandHeaderProps {
  role: UserRole
  onBackToRoleSelect: () => void
  transparent?: boolean
  switchLabel?: string
}

export function BrandHeader({
  role,
  onBackToRoleSelect,
  transparent = false,
  switchLabel = 'Switch Role',
}: BrandHeaderProps) {
  return (
    <header
      className={`z-30 transition-colors duration-300 ${
        transparent
          ? 'bg-transparent'
          : 'sticky top-0 border-b border-[#E4DEC9] bg-[#FAF8F2]/95 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={onBackToRoleSelect}
          className="transition-opacity hover:opacity-85 focus:outline-none"
          aria-label="BeleSiri Home"
        >
          <LogoMark size="compact" />
        </button>

        {role !== 'landing' && (
          <button
            type="button"
            onClick={onBackToRoleSelect}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CCB8] bg-white px-3.5 py-2 text-xs font-medium text-[#1B3B24] shadow-xs transition hover:border-[#2F6B3F] hover:bg-[#F2F7F2]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#2F6B3F]" />
            <span>{switchLabel}</span>
          </button>
        )}
      </div>
    </header>
  )
}
