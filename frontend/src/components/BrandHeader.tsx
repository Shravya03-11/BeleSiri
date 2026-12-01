import { AlertTriangle, ArrowLeft, Leaf, LineChart, Sprout, Store, Warehouse } from 'lucide-react'
import { Bilingual } from './Bilingual'
import { LogoMark } from './LogoMark'

export type UserRole = 'landing' | 'farmer' | 'buyer' | 'hub_operator'
export type ActiveView = 'portal' | 'intelligence' | 'freshness' | 'market-watch'

interface BrandHeaderProps {
  role: UserRole
  activeView?: ActiveView
  onSelectView?: (view: ActiveView) => void
  onBackToRoleSelect: () => void
  unreadAlertCount?: number
  transparent?: boolean
}

export function BrandHeader({
  role,
  activeView = 'portal',
  onSelectView,
  onBackToRoleSelect,
  unreadAlertCount = 0,
  transparent = false,
}: BrandHeaderProps) {
  return (
    <header
      className={`z-30 transition-colors duration-300 ${
        transparent
          ? 'bg-transparent'
          : 'sticky top-0 border-b border-[#E3DCC9] bg-[#FAF8F2]/92 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <button
          type="button"
          onClick={onBackToRoleSelect}
          className="inline-flex items-center gap-3 text-left transition-transform duration-200 hover:scale-[1.01] focus:outline-none"
          aria-label="BeleSiri Home"
        >
          <LogoMark size="compact" />
          <div className="hidden md:block">
            <Bilingual
              en="Save the harvest. Protect farmer income."
              kn="ನಿಮ್ಮ ಬೆಳೆ, ನಿಮ್ಮ ಬೆಲೆ, ನಿಮ್ಮ ಸಮೃದ್ಧಿ."
              enClassName="text-xs font-semibold text-[#1B3B24]"
              knClassName="text-[11px] font-medium text-[#2F6B3F]"
            />
          </div>
        </button>

        {role !== 'landing' && (
          <div className="flex flex-wrap items-center gap-2">
            {onSelectView && (
              <>
                <button
                  type="button"
                  onClick={() => onSelectView('portal')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                    activeView === 'portal'
                      ? 'bg-[#2F6B3F] text-white'
                      : 'border border-[#D4CCB8] bg-white text-[#1B3B24] hover:border-[#2F6B3F]'
                  }`}
                >
                  {role === 'farmer' ? (
                    <Sprout className="h-3.5 w-3.5" />
                  ) : role === 'hub_operator' ? (
                    <Warehouse className="h-3.5 w-3.5" />
                  ) : (
                    <Store className="h-3.5 w-3.5" />
                  )}
                  <Bilingual
                    en={
                      role === 'farmer'
                        ? 'Farmer Desk'
                        : role === 'hub_operator'
                          ? 'Hub Operator Desk'
                          : 'Buyer Desk'
                    }
                    kn={
                      role === 'farmer'
                        ? 'ರೈತ ವಿಭಾಗ'
                        : role === 'hub_operator'
                          ? 'ಕೇಂದ್ರ ನಿರ್ವಹಣೆ'
                          : 'ಖರೀದಿದಾರ'
                    }
                    inline
                    knClassName={activeView === 'portal' ? 'text-white/85' : 'text-[#4A6852]'}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('intelligence')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                    activeView === 'intelligence'
                      ? 'bg-[#2F6B3F] text-white'
                      : 'border border-[#D4CCB8] bg-white text-[#1B3B24] hover:border-[#2F6B3F]'
                  }`}
                >
                  <LineChart className="h-3.5 w-3.5" />
                  <Bilingual
                    en="Market Intelligence"
                    kn="ಮಾರುಕಟ್ಟೆ ವಿಶ್ಲೇಷಣೆ"
                    inline
                    knClassName={
                      activeView === 'intelligence' ? 'text-white/85' : 'text-[#4A6852]'
                    }
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('freshness')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                    activeView === 'freshness'
                      ? 'bg-[#2F6B3F] text-white'
                      : 'border border-[#D4CCB8] bg-white text-[#1B3B24] hover:border-[#2F6B3F]'
                  }`}
                >
                  <Leaf className="h-3.5 w-3.5" />
                  <Bilingual
                    en="Freshness Intelligence"
                    kn="ತಾಜಾತನ ವಿಶ್ಲೇಷಣೆ"
                    inline
                    knClassName={
                      activeView === 'freshness' ? 'text-white/85' : 'text-[#4A6852]'
                    }
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('market-watch')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                    activeView === 'market-watch'
                      ? 'bg-[#9A3F32] text-white'
                      : 'border border-[#E3C2BC] bg-[#FDF5F3] text-[#8B382E] hover:border-[#9A3F32]'
                  }`}
                >
                  <span className="relative flex h-2 w-2">
                    {unreadAlertCount > 0 && (
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C85343] opacity-75" />
                    )}
                    <span
                      className={`relative inline-flex h-2 w-2 rounded-full ${
                        activeView === 'market-watch' ? 'bg-white' : 'bg-[#B84A39]'
                      }`}
                    />
                  </span>
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <Bilingual
                    en={`Market Watch${unreadAlertCount > 0 ? ` (${unreadAlertCount})` : ''}`}
                    kn="ಮಾರುಕಟ್ಟೆ ಎಚ್ಚರಿಕೆ"
                    inline
                    knClassName={
                      activeView === 'market-watch' ? 'text-white/85' : 'text-[#8B382E]/85'
                    }
                  />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onBackToRoleSelect}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4CCB8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1B3B24] transition hover:border-[#2F6B3F] hover:bg-[#F3F8F3] active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#2F6B3F]" />
              <Bilingual en="Switch Role" kn="ಪಾತ್ರ ಬದಲಿಸಿ" inline knClassName="text-[#2F6B3F]" />
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
