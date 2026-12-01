import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Globe,
  Leaf,
  LineChart,
  ShieldAlert,
  Sprout,
  Store,
  Warehouse,
} from 'lucide-react'
import { type NotificationRecord, type SpoilageAlertRecord } from '../api/client'
import { LANGUAGE_OPTIONS, useLanguage, type SupportedLang } from '../i18n/LanguageContext'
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
  notifications?: NotificationRecord[]
  freshnessAlerts?: SpoilageAlertRecord[]
  onMarkNotificationRead?: (id: number) => void
  onMarkFreshnessAlertRead?: (id: number) => void
  transparent?: boolean
}

export function BrandHeader({
  role,
  activeView = 'portal',
  onSelectView,
  onBackToRoleSelect,
  unreadAlertCount = 0,
  notifications = [],
  freshnessAlerts = [],
  onMarkNotificationRead,
  onMarkFreshnessAlertRead,
  transparent = false,
}: BrandHeaderProps) {
  const [alertsOpen, setAlertsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement | null>(null)
  const { lang, setLang } = useLanguage()

  const unreadNotifCount = notifications.filter((n) => !n.is_read).length
  const unreadFreshnessCount = freshnessAlerts.filter((a) => !a.is_read).length
  const totalBellUnread = unreadNotifCount + unreadFreshnessCount + unreadAlertCount

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setAlertsOpen(false)
      }
    }
    if (alertsOpen) {
      document.addEventListener('mousedown', handleOutside)
    }
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [alertsOpen])

  return (
    <header
      className={`z-40 w-full transition-colors duration-300 ${
        transparent
          ? 'bg-transparent'
          : 'sticky top-0 border-b border-[#DED6C3] bg-[#FAF7EE]/92 shadow-[0_2px_14px_rgba(27,59,36,0.05)] backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2.5 px-3 py-2 sm:px-6">
        <button
          type="button"
          onClick={onBackToRoleSelect}
          className="inline-flex min-w-0 shrink-0 items-center gap-2.5 text-left transition-transform duration-200 hover:scale-[1.01] focus:outline-none"
          aria-label="BeleSiri Home"
        >
          <LogoMark size="compact" />
          <div className="hidden xl:block">
            <Bilingual
              en="Save the harvest. Protect farmer income."
              kn="ನಿಮ್ಮ ಬೆಳೆ, ನಿಮ್ಮ ಬೆಲೆ, ನಿಮ್ಮ ಸಮೃದ್ಧಿ."
              enClassName="text-xs font-semibold text-[#1B3B24]"
              knClassName="text-[11px] font-medium text-[#2F6B3F]"
            />
          </div>
        </button>

        {role === 'landing' && (
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4CCB8] bg-white/92 px-2.5 py-1.5 shadow-xs">
            <Globe className="h-3.5 w-3.5 text-[#2F6B3F]" />
            <select
              aria-label="Select supporting language"
              value={lang}
              onChange={(e) => setLang(e.target.value as SupportedLang)}
              className="bg-transparent text-xs font-semibold text-[#1B3B24] focus:outline-none"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeLabel} ({opt.englishName})
                </option>
              ))}
            </select>
          </div>
        )}

        {role !== 'landing' && (
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
            {onSelectView && (
              <nav
                aria-label="Primary Workspace Navigation"
                className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto py-0.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectView('portal')}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                    activeView === 'portal'
                      ? 'bg-[#2F6B3F] text-white shadow-xs'
                      : 'border border-[#D4CCB8] bg-white/95 text-[#1B3B24] hover:border-[#2F6B3F]'
                  }`}
                >
                  {role === 'farmer' ? (
                    <Sprout className="h-3.5 w-3.5 shrink-0" />
                  ) : role === 'hub_operator' ? (
                    <Warehouse className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Store className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <Bilingual
                    en={
                      role === 'farmer'
                        ? 'Farmer Desk'
                        : role === 'hub_operator'
                          ? 'Hub Desk'
                          : 'Buyer Desk'
                    }
                    kn={
                      role === 'farmer'
                        ? 'ರೈತ ವಿಭಾಗ'
                        : role === 'hub_operator'
                          ? 'ಕೇಂದ್ರ ವಿಭಾಗ'
                          : 'ಖರೀದಿದಾರ'
                    }
                    inline
                    knClassName={activeView === 'portal' ? 'text-white/85' : 'text-[#4A6852]'}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('intelligence')}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                    activeView === 'intelligence'
                      ? 'bg-[#2F6B3F] text-white shadow-xs'
                      : 'border border-[#D4CCB8] bg-white/95 text-[#1B3B24] hover:border-[#2F6B3F]'
                  }`}
                >
                  <LineChart className="h-3.5 w-3.5 shrink-0" />
                  <Bilingual
                    en="Market Intel"
                    kn="ಮಾರುಕಟ್ಟೆ"
                    inline
                    knClassName={
                      activeView === 'intelligence' ? 'text-white/85' : 'text-[#4A6852]'
                    }
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('freshness')}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                    activeView === 'freshness'
                      ? 'bg-[#2F6B3F] text-white shadow-xs'
                      : 'border border-[#D4CCB8] bg-white/95 text-[#1B3B24] hover:border-[#2F6B3F]'
                  }`}
                >
                  <Leaf className="h-3.5 w-3.5 shrink-0" />
                  <Bilingual
                    en="Freshness"
                    kn="ತಾಜಾತನ"
                    inline
                    knClassName={
                      activeView === 'freshness' ? 'text-white/85' : 'text-[#4A6852]'
                    }
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('market-watch')}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                    activeView === 'market-watch'
                      ? 'bg-[#9A3F32] text-white shadow-xs'
                      : 'border border-[#E3C2BC] bg-[#FDF5F3] text-[#8B382E] hover:border-[#9A3F32]'
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <Bilingual
                    en={`Market Watch${unreadAlertCount > 0 ? ` (${unreadAlertCount})` : ''}`}
                    kn="ಬೆಲೆ ಎಚ್ಚರಿಕೆ"
                    inline
                    knClassName={
                      activeView === 'market-watch' ? 'text-white/85' : 'text-[#8B382E]/85'
                    }
                  />
                </button>
              </nav>
            )}

            {/* Top-Right Corner Utilities: Language Switcher + Alerts Bell + Switch Role */}
            <div className="flex shrink-0 items-center gap-1.5">
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#D4CCB8] bg-white/95 px-2 py-1.5 text-xs font-semibold text-[#1B3B24] hover:border-[#2F6B3F]">
                <Globe className="h-3.5 w-3.5 shrink-0 text-[#2F6B3F]" />
                <select
                  aria-label="Select supporting language"
                  value={lang}
                  onChange={(e) => setLang(e.target.value as SupportedLang)}
                  className="max-w-[92px] bg-transparent text-xs font-semibold text-[#1B3B24] focus:outline-none sm:max-w-none"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.nativeLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setAlertsOpen((v) => !v)}
                  aria-label="Open Alerts"
                  className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                    alertsOpen
                      ? 'border-[#2F6B3F] bg-[#EDF5EE] text-[#1B3B24]'
                      : 'border-[#D4CCB8] bg-white/95 text-[#1B3B24] hover:border-[#2F6B3F]'
                  }`}
                >
                  <Bell className="h-3.5 w-3.5 text-[#2F6B3F]" />
                  <Bilingual
                    en="Alerts"
                    kn="ಸೂಚನೆ"
                    inline
                    className="hidden sm:inline"
                    knClassName="text-[#4A6852]"
                  />
                  {totalBellUnread > 0 && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B84A39] px-1 text-[10px] font-bold text-white">
                      {totalBellUnread}
                    </span>
                  )}
                </button>

                {alertsOpen && (
                  <div className="animate-modal-pop absolute right-0 top-full z-50 mt-2 w-[min(92vw,24rem)] overflow-hidden rounded-2xl border border-[#D4CCB8] bg-[#FAF8F2] shadow-xl">
                    <div className="flex items-center justify-between border-b border-[#E3DCC9] bg-white px-4 py-3">
                      <Bilingual
                        en="BeleSiri Alerts & Updates"
                        kn="ಎಚ್ಚರಿಕೆಗಳು ಮತ್ತು ಸೂಚನೆಗಳು"
                        enClassName="text-xs font-bold text-[#1B3B24]"
                        knClassName="text-[10px]"
                      />
                      <span className="rounded-full bg-[#FDF5F3] px-2 py-0.5 text-[10px] font-bold text-[#9A3F32]">
                        {totalBellUnread} unread
                      </span>
                    </div>

                    <div className="max-h-80 space-y-2 overflow-y-auto p-3 text-xs">
                      {freshnessAlerts.slice(0, 4).map((fa) => (
                        <div
                          key={`fa-${fa.id}`}
                          className="rounded-xl border border-amber-200 bg-amber-50/90 p-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="inline-flex items-center gap-1 font-bold text-[#1B3B24]">
                              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#B54708]" />
                              {fa.commodity} ({fa.tracking_id})
                            </span>
                            {!fa.is_read && onMarkFreshnessAlertRead && (
                              <button
                                type="button"
                                onClick={() => onMarkFreshnessAlertRead(fa.id)}
                                className="shrink-0 text-[10px] font-semibold text-[#2F6B3F] underline"
                              >
                                Read
                              </button>
                            )}
                          </div>
                          <p className="mt-1 text-[11px] text-[#35533C]">{fa.reason}</p>
                        </div>
                      ))}

                      {notifications.slice(0, 5).map((n) => (
                        <div
                          key={`n-${n.id}`}
                          className={`rounded-xl border p-2.5 ${
                            n.is_read
                              ? 'border-[#ECE6D8] bg-white/70 opacity-75'
                              : 'border-[#CFE0D0] bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-[#1B3B24]">{n.title}</span>
                            {!n.is_read && onMarkNotificationRead && (
                              <button
                                type="button"
                                onClick={() => onMarkNotificationRead(n.id)}
                                className="shrink-0 text-[10px] font-semibold text-[#2F6B3F] underline"
                              >
                                Mark Read
                              </button>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#46634D]">{n.message}</p>
                        </div>
                      ))}

                      {notifications.length === 0 && freshnessAlerts.length === 0 && (
                        <div className="flex flex-col items-center py-6 text-center text-[#5A6D5E]">
                          <CheckCircle2 className="mb-1.5 h-5 w-5 text-[#2F6B3F]" />
                          <Bilingual
                            en="All caught up — no unread alerts."
                            kn="ಯಾವುದೇ ಹೊಸ ಸೂಚನೆಗಳಿಲ್ಲ."
                            enClassName="text-xs font-medium"
                            knClassName="text-[10px]"
                          />
                        </div>
                      )}
                    </div>

                    {onSelectView && (
                      <div className="grid grid-cols-2 gap-2 border-t border-[#E3DCC9] bg-white p-2.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectView('freshness')
                            setAlertsOpen(false)
                          }}
                          className="rounded-lg border border-[#D4E2D4] bg-[#F4F8F4] px-2.5 py-1.5 font-semibold text-[#1F6E43]"
                        >
                          Freshness Alerts →
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectView('market-watch')
                            setAlertsOpen(false)
                          }}
                          className="rounded-lg border border-[#E3C2BC] bg-[#FDF5F3] px-2.5 py-1.5 font-semibold text-[#8B382E]"
                        >
                          Market Watch →
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onBackToRoleSelect}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4CCB8] bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-[#1B3B24] transition hover:border-[#2F6B3F] hover:bg-[#F3F8F3] active:scale-[0.98]"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#2F6B3F]" />
                <Bilingual
                  en="Switch Role"
                  kn="ಬದಲಿಸಿ"
                  inline
                  className="hidden sm:inline"
                  knClassName="text-[#2F6B3F]"
                />
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
