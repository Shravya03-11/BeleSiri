import { ArrowRight } from 'lucide-react'
import { BrandHeader } from './BrandHeader'
import { LogoMark } from './LogoMark'

interface HeroLandingProps {
  introDone: boolean
  onSkipIntro: () => void
  onSelectRole: (role: 'farmer' | 'buyer') => void
}

export function HeroLanding({ introDone, onSkipIntro, onSelectRole }: HeroLandingProps) {
  return (
    <section className="relative flex min-h-screen flex-col overflow-hidden bg-[#FAF8F2]">
      {/* High-resolution agricultural field background with subtle drift */}
      <div
        aria-hidden="true"
        className="animate-field-drift pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/hero-field.jpg')" }}
      />
      {/* Warm ivory & botanical readability scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAF8F2]/90 via-[#FAF8F2]/75 to-[#F2EDE3]/92"
      />

      {/* Top-left standalone logo after intro transition */}
      {introDone && (
        <div className="animate-gentle-reveal relative z-20">
          <BrandHeader role="landing" onBackToRoleSelect={() => {}} transparent />
        </div>
      )}

      {/* Center Stage */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
        {!introDone ? (
          <div className="animate-hero-logo flex max-w-lg flex-col items-center text-center">
            <LogoMark size="hero" />
            <p className="font-kannada fluid-h2 mt-3 font-medium text-[#2F6B3F]">
              ನಿಮ್ಮ ಬೆಳೆ, ನಿಮ್ಮ ಬೆಲೆ, ನಿಮ್ಮ ಸಮೃದ್ಧಿ.
            </p>
            <button
              type="button"
              onClick={onSkipIntro}
              className="mt-7 inline-flex items-center gap-1.5 rounded-lg border border-[#C9C1AD] bg-white/85 px-4 py-2 text-xs font-medium text-[#1B3B24] transition hover:bg-white"
            >
              <span>Continue</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#2F6B3F]" />
            </button>
          </div>
        ) : (
          <div className="animate-gentle-reveal w-full max-w-4xl text-center">
            <p className="font-kannada fluid-h2 font-semibold text-[#2F6B3F]">
              ನಿಮ್ಮ ಬೆಳೆ, ನಿಮ್ಮ ಬೆಲೆ, ನಿಮ್ಮ ಸಮೃದ್ಧಿ.
            </p>

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              {/* Farmer Selection Card */}
              <button
                type="button"
                onClick={() => onSelectRole('farmer')}
                className="group overflow-hidden rounded-2xl border border-[#D8E0D4] bg-white/95 text-left shadow-[0_10px_30px_rgba(27,59,36,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-[#2F6B3F] hover:shadow-[0_16px_36px_rgba(27,59,36,0.14)]"
              >
                <div className="h-44 w-full overflow-hidden bg-[#ECE7DB] sm:h-48">
                  <img
                    src="/farmer-card.jpg"
                    alt="Indian farmer holding freshly harvested chrysanthemums"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5 sm:p-6">
                  <h2 className="fluid-h1 font-semibold text-[#1B3B24]">I&apos;m a Farmer</h2>
                  <p className="font-kannada fluid-body mt-0.5 font-medium text-[#2F6B3F]">
                    ನಾನು ರೈತ / ರೈತೆ
                  </p>
                  <p className="fluid-small mt-2 text-[#4B5D4E]">
                    Find suitable buyers for your produce.
                  </p>
                  <div className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#2F6B3F]">
                    <span>Open Farmer Portal</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </button>

              {/* Buyer Selection Card */}
              <button
                type="button"
                onClick={() => onSelectRole('buyer')}
                className="group overflow-hidden rounded-2xl border border-[#DFD8C8] bg-white/95 text-left shadow-[0_10px_30px_rgba(27,59,36,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-[#2F6B3F] hover:shadow-[0_16px_36px_rgba(27,59,36,0.14)]"
              >
                <div className="h-44 w-full overflow-hidden bg-[#ECE7DB] sm:h-48">
                  <img
                    src="/buyer-card.jpg"
                    alt="Agricultural produce buyer inspecting fresh harvest crates"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5 sm:p-6">
                  <h2 className="fluid-h1 font-semibold text-[#1B3B24]">I&apos;m a Buyer</h2>
                  <p className="font-kannada fluid-body mt-0.5 font-medium text-[#4A6150]">
                    ನಾನು ಖರೀದಿದಾರ
                  </p>
                  <p className="fluid-small mt-2 text-[#4B5D4E]">
                    Discover and purchase available produce.
                  </p>
                  <div className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#2F6B3F]">
                    <span>Open Buyer Portal</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
