import { ArrowRight, Leaf, Warehouse } from 'lucide-react'
import { Bilingual } from './Bilingual'
import { BrandHeader } from './BrandHeader'
import { LogoMark } from './LogoMark'

interface HeroLandingProps {
  introDone: boolean
  onSkipIntro: () => void
  onSelectRole: (role: 'farmer' | 'buyer' | 'hub_operator') => void
}

export function HeroLanding({ introDone, onSkipIntro, onSelectRole }: HeroLandingProps) {
  return (
    <section className="relative flex min-h-screen flex-col overflow-hidden bg-[#FAF8F2]">
      {/* High-resolution agricultural background with slow zoom */}
      <div
        aria-hidden="true"
        className="animate-field-zoom pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/hero-field.jpg')" }}
      />
      {/* Warm ivory & sunlight overlays */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAF8F2]/88 via-[#FAF8F2]/70 to-[#F2EDE3]/92"
      />
      <div
        aria-hidden="true"
        className="animate-sun-sweep pointer-events-none absolute -top-24 left-1/3 h-80 w-96 rounded-full bg-[#F8DE9C]/45 blur-3xl"
      />

      {/* Gentle botanical leaf movement */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <Leaf className="animate-leaf-sway absolute left-[10%] top-[24%] h-5 w-5 text-[#2F6B3F]/28" />
        <Leaf className="animate-leaf-sway absolute right-[14%] top-[32%] h-4 w-4 text-[#4B8559]/28" />
      </div>

      {/* Top-left standalone sticker logo after landing animation */}
      {introDone && (
        <div className="animate-page-reveal relative z-20">
          <BrandHeader role="landing" onBackToRoleSelect={() => {}} transparent />
        </div>
      )}

      {/* Center Stage */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-4 sm:px-6 sm:py-6">
        {!introDone ? (
          <div className="animate-logo-entrance flex max-w-xl flex-col items-center text-center">
            <LogoMark size="hero" />

            <div className="mt-5">
              <Bilingual
                en="Save the harvest. Protect the farmer's income."
                kn="ನಿಮ್ಮ ಬೆಳೆ, ನಿಮ್ಮ ಬೆಲೆ, ನಿಮ್ಮ ಸಮೃದ್ಧಿ."
                enClassName="fluid-h2 font-semibold text-[#1B3B24]"
                knClassName="mt-1 text-base font-medium text-[#2F6B3F]"
              />
            </div>

            <button
              type="button"
              onClick={onSkipIntro}
              className="mt-7 inline-flex items-center gap-2 rounded-xl border border-[#C9C1AD] bg-white/90 px-4 py-2 text-xs font-semibold text-[#1B3B24] transition hover:bg-white active:scale-[0.98]"
            >
              <Bilingual en="Continue" kn="ಮುಂದುವರಿಸಿ" inline knClassName="text-[#2F6B3F]" />
              <ArrowRight className="h-3.5 w-3.5 text-[#2F6B3F]" />
            </button>
          </div>
        ) : (
          <div className="animate-page-reveal w-full max-w-5xl text-center">
            <Bilingual
              en="Welcome to BeleSiri"
              kn="ನಿಮ್ಮ ಬೆಳೆ, ನಿಮ್ಮ ಬೆಲೆ, ನಿಮ್ಮ ಸಮೃದ್ಧಿ."
              enClassName="fluid-hero font-semibold tracking-tight text-[#1B3B24]"
              knClassName="mt-1 text-sm font-medium text-[#2F6B3F] sm:text-base"
            />

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onSelectRole('farmer')}
                className="group overflow-hidden rounded-2xl border border-[#D4DFD2] bg-white/95 text-left shadow-[0_10px_28px_rgba(27,59,36,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-[#2F6B3F] hover:shadow-[0_16px_36px_rgba(27,59,36,0.14)] active:scale-[0.99]"
              >
                <div className="h-36 w-full overflow-hidden bg-[#ECE7DB] sm:h-44">
                  <img
                    src="/farmer-card.jpg"
                    alt="Karnataka farmer holding freshly harvested chrysanthemum flowers"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-4 sm:p-5">
                  <Bilingual
                    en="I'm a Farmer"
                    kn="ನಾನು ರೈತ / ರೈತೆ"
                    enClassName="fluid-h1 font-semibold text-[#1B3B24]"
                    knClassName="text-sm font-semibold text-[#2F6B3F]"
                  />
                  <div className="mt-2.5">
                    <Bilingual
                      en="Find suitable buyers, track market prices, and maximize your net earnings."
                      kn="ನಿಮ್ಮ ಬೆಳೆಗೆ ಸೂಕ್ತ ಖರೀದಿದಾರರನ್ನು ಹುಡುಕಿ, ಮಾರುಕಟ್ಟೆ ದರ ನೋಡಿ ಉತ್ತಮ ನಿವ್ವಳ ಆದಾಯ ಪಡೆಯಿರಿ."
                      enClassName="fluid-small text-[#3E5243]"
                      knClassName="text-[11px] text-[#5C7261]"
                    />
                  </div>
                  <div className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#2F6B3F]">
                    <Bilingual
                      en="Continue as Farmer"
                      kn="ರೈತರಾಗಿ ಮುಂದುವರಿಸಿ"
                      inline
                      knClassName="font-medium"
                    />
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectRole('buyer')}
                className="group overflow-hidden rounded-2xl border border-[#DFD8C8] bg-white/95 text-left shadow-[0_10px_28px_rgba(27,59,36,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-[#2F6B3F] hover:shadow-[0_16px_36px_rgba(27,59,36,0.14)] active:scale-[0.99]"
              >
                <div className="h-36 w-full overflow-hidden bg-[#ECE7DB] sm:h-44">
                  <img
                    src="/buyer-card.jpg"
                    alt="Produce buyer inspecting fresh agricultural crates"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-4 sm:p-5">
                  <Bilingual
                    en="I'm a Buyer"
                    kn="ನಾನು ಖರೀದಿದಾರ"
                    enClassName="fluid-h1 font-semibold text-[#1B3B24]"
                    knClassName="text-sm font-semibold text-[#4A6150]"
                  />
                  <div className="mt-2.5">
                    <Bilingual
                      en="Discover nearby harvests, monitor mandi trends, and procure directly."
                      kn="ಹತ್ತಿರದ ತಾಜಾ ಬೆಳೆಗಳನ್ನು ಹುಡುಕಿ, ಮಾರುಕಟ್ಟೆ ಪ್ರವೃತ್ತಿ ನೋಡಿ ನೇರವಾಗಿ ಖರೀದಿಸಿ."
                      enClassName="fluid-small text-[#3E5243]"
                      knClassName="text-[11px] text-[#5C7261]"
                    />
                  </div>
                  <div className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#2F6B3F]">
                    <Bilingual
                      en="Continue as Buyer"
                      kn="ಖರೀದಿದಾರರಾಗಿ ಮುಂದುವರಿಸಿ"
                      inline
                      knClassName="font-medium"
                    />
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </button>
            </div>

            {/* Hub Operator / Quality Inspector Entry Card */}
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => onSelectRole('hub_operator')}
                className="group flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4CCB8] bg-white/92 px-5 py-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#2F6B3F] hover:bg-white"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F4EC] text-[#2F6B3F]">
                    <Warehouse className="h-5 w-5" />
                  </div>
                  <div>
                    <Bilingual
                      en="I'm a Hub Operator / Quality Inspector"
                      kn="ನಾನು ಸಂಗ್ರಹಣಾ ಕೇಂದ್ರ ನಿರ್ವಾಹಕ / ಗುಣಮಟ್ಟ ತಪಾಸಕ"
                      enClassName="text-sm font-bold text-[#1B3B24]"
                      knClassName="text-xs font-medium text-[#2F6B3F]"
                    />
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B3F]">
                  <Bilingual en="Open Hub Desk" kn="ಕೇಂದ್ರ ತೆರೆಯಿರಿ" inline />
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
