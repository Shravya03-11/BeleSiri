import { ArrowLeft } from 'lucide-react'
import { Bilingual } from './Bilingual'
import { LogoMark } from './LogoMark'

export type UserRole = 'landing' | 'farmer' | 'buyer'

interface BrandHeaderProps {
  role: UserRole
  onBackToRoleSelect: () => void
  transparent?: boolean
}

export function BrandHeader({
  role,
  onBackToRoleSelect,
  transparent = false,
}: BrandHeaderProps) {
  return (
    <header
      className={`z-30 transition-colors duration-300 ${
        transparent
          ? 'bg-transparent'
          : 'sticky top-0 border-b border-[#E3DCC9] bg-[#FAF8F2]/95 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <button
          type="button"
          onClick={onBackToRoleSelect}
          className="inline-flex items-center gap-3 text-left transition-transform duration-200 hover:scale-[1.02] focus:outline-none"
          aria-label="BeleSiri Home"
        >
          <LogoMark size="compact" />
          <div className="hidden sm:block">
            <Bilingual
              en="Save the harvest. Protect farmer income."
              kn="ನಿಮ್ಮ ಬೆಳೆ, ನಿಮ್ಮ ಬೆಲೆ, ನಿಮ್ಮ ಸಮೃದ್ಧಿ."
              enClassName="text-xs font-semibold text-[#1B3B24]"
              knClassName="text-[11px] font-medium text-[#2F6B3F]"
            />
          </div>
        </button>

        {role !== 'landing' && (
          <button
            type="button"
            onClick={onBackToRoleSelect}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D4CCB8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1B3B24] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2F6B3F] hover:bg-[#F3F8F3] active:scale-[0.98]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#2F6B3F]" />
            <Bilingual
              en="Switch Role"
              kn="ಪಾತ್ರ ಬದಲಿಸಿ"
              inline
              knClassName="font-medium text-[#2F6B3F]"
            />
          </button>
        )}
      </div>
    </header>
  )
}
