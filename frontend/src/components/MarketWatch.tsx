import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import {
  api,
  type MarketWatchAlert,
  type MarketWatchPreferences,
  type MarketWatchStatus,
} from '../api/client'
import { Bilingual, CountUpNumber } from './Bilingual'

interface MarketWatchProps {
  onRescueCrop?: (commodity: string, marketName: string) => void
  onAlertsUpdated?: () => void
}

const WATCHABLE_CROPS = [
  'Tomato',
  'Chrysanthemum',
  'Spinach',
  'Onion',
  'Potato',
  'Marigold',
  'Jasmine',
  'Grapes',
  'Cabbage',
]

export function MarketWatch({ onRescueCrop, onAlertsUpdated }: MarketWatchProps) {
  const [alerts, setAlerts] = useState<MarketWatchAlert[]>([])
  const [status, setStatus] = useState<MarketWatchStatus | null>(null)
  const [prefs, setPrefs] = useState<MarketWatchPreferences>({
    followed_crops: ['Tomato', 'Chrysanthemum', 'Spinach'],
    followed_markets: ['Chikkaballapur APMC', 'Bengaluru APMC'],
    watch_pct: 5,
    significant_pct: 10,
    critical_pct: 20,
  })
  const [showAllHistory, setShowAllHistory] = useState(true)
  const [onlyFollowed, setOnlyFollowed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [evaluating, setEvaluating] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [alertList, statusRes, prefRes] = await Promise.all([
        api.getMarketWatchAlerts(!showAllHistory),
        api.getMarketWatchStatus(),
        api.getMarketWatchPrefs(),
      ])
      setAlerts(alertList)
      setStatus(statusRes)
      setPrefs(prefRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load BeleSiri Market Watch')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [showAllHistory])

  const handleMarkRead = async (id: number) => {
    try {
      await api.markMarketAlertRead(id)
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, is_read: true } : a)))
      const nextStatus = await api.getMarketWatchStatus()
      setStatus(nextStatus)
      onAlertsUpdated?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update alert')
    }
  }

  const handleSavePrefsAndEvaluate = async (e: React.FormEvent) => {
    e.preventDefault()
    setEvaluating(true)
    setMessage(null)
    try {
      await api.saveMarketWatchPrefs(prefs)
      const [nextAlerts, nextStatus] = await Promise.all([
        api.getMarketWatchAlerts(false),
        api.getMarketWatchStatus(),
      ])
      setAlerts(nextAlerts)
      setStatus(nextStatus)
      setMessage('Updated watch preferences and re-evaluated dated market records.')
      onAlertsUpdated?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save preferences')
    } finally {
      setEvaluating(false)
    }
  }

  const handleEvaluateNow = async () => {
    setEvaluating(true)
    setMessage(null)
    try {
      const nextAlerts = await api.evaluateMarketWatch()
      const nextStatus = await api.getMarketWatchStatus()
      setAlerts(nextAlerts)
      setStatus(nextStatus)
      setMessage(`Evaluated historical records: ${nextAlerts.length} active price-drop alerts.`)
      onAlertsUpdated?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed')
    } finally {
      setEvaluating(false)
    }
  }

  const toggleFollowedCrop = (crop: string) => {
    setPrefs((prev) => ({
      ...prev,
      followed_crops: prev.followed_crops.includes(crop)
        ? prev.followed_crops.filter((c) => c !== crop)
        : [...prev.followed_crops, crop],
    }))
  }

  const visibleAlerts = onlyFollowed
    ? alerts.filter((a) => prefs.followed_crops.includes(a.commodity))
    : alerts

  return (
    <section className="bg-agri-watch min-h-[calc(100vh-58px)] w-full overflow-x-hidden px-3 py-4 sm:px-6 sm:py-6">
      <div className="animate-page-reveal mx-auto w-full max-w-7xl min-w-0 space-y-5">
        {/* Header & Status Banner */}
        <div className="rounded-2xl border border-[#E5D3C2] bg-[#FFFEFA]/94 p-4 shadow-xs backdrop-blur-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#9A3F32]">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C85343] opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#9A3F32]" />
                </span>
                <Bilingual
                  en="BeleSiri Market Watch — Price Crash Detection"
                  kn="ಬೆಳೆಸಿರಿ ಮಾರ್ಕೆಟ್ ವಾಚ್ — ಬೆಲೆ ಕುಸಿತದ ಮುನ್ನೆಚ್ಚರಿಕೆ"
                  inline
                />
              </div>
              <Bilingual
                en="Dated Market Drop Alerts & Alternative Buyer Routing"
                kn="ದಾಖಲಾದ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಇಳಿಕೆ ಎಚ್ಚರಿಕೆಗಳು ಮತ್ತು ಪರ್ಯಾಯ ಖರೀದಿದಾರರ ಮಾರ್ಗದರ್ಶನ"
                enClassName="fluid-h1 mt-1 font-semibold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#5A6D5E]"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleEvaluateNow()}
              disabled={evaluating}
              className="inline-flex items-center gap-2 rounded-xl bg-[#9A3F32] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#7F3227] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${evaluating ? 'animate-spin' : ''}`} />
              <Bilingual
                en="Evaluate Market Records"
                kn="ದರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ"
                inline
                knClassName="text-white/85"
              />
            </button>
          </div>

          {status && (
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#E8C9C3] bg-[#FDF5F3] p-3.5">
                <Bilingual
                  en="Critical Crash Alerts"
                  kn="ತೀವ್ರ ಕುಸಿತದ ಎಚ್ಚರಿಕೆ"
                  enClassName="text-[11px] font-semibold text-[#8B382E]"
                  knClassName="text-[10px]"
                />
                <div className="mt-1 text-2xl font-bold text-[#9A3F32]">
                  <CountUpNumber value={status.critical_count} />
                </div>
              </div>
              <div className="rounded-xl border border-[#EADBC2] bg-[#FCF7EC] p-3.5">
                <Bilingual
                  en="Significant Drops"
                  kn="ಗಮನಾರ್ಹ ಇಳಿಕೆ"
                  enClassName="text-[11px] font-semibold text-[#7A561E]"
                  knClassName="text-[10px]"
                />
                <div className="mt-1 text-2xl font-bold text-[#9A6B26]">
                  <CountUpNumber value={status.significant_count} />
                </div>
              </div>
              <div className="rounded-xl border border-[#DCE5DA] bg-[#F4F8F4] p-3.5">
                <Bilingual
                  en="Unread Alerts"
                  kn="ಓದದ ಎಚ್ಚರಿಕೆಗಳು"
                  enClassName="text-[11px] font-semibold text-[#2F6B3F]"
                  knClassName="text-[10px]"
                />
                <div className="mt-1 text-2xl font-bold text-[#1B3B24]">
                  <CountUpNumber value={status.unread_count} />
                </div>
              </div>
              <div className="rounded-xl border border-[#E2DAC8] bg-[#FAF8F2] p-3.5 text-[11px] text-[#5A6D5E]">
                <div className="flex items-center gap-1 font-semibold text-[#1B3B24]">
                  <Clock className="h-3.5 w-3.5 text-[#2F6B3F]" />
                  <span>Thresholds (Demo)</span>
                </div>
                <div className="mt-1">
                  Watch ≥{status.thresholds.watch_pct}% · Sig ≥{status.thresholds.significant_pct}% ·
                  Crit ≥{status.thresholds.critical_pct}%
                </div>
                <div className="mt-0.5 text-[10px]">{status.threshold_note}</div>
              </div>
            </div>
          )}
        </div>

        {message && (
          <div className="animate-success-pop flex items-center gap-2 rounded-xl border border-[#C6DEC8] bg-[#EFF7F0] px-4 py-2.5 text-xs font-semibold text-[#1B3B24]">
            <CheckCircle2 className="h-4 w-4 text-[#2F6B3F]" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#E6C5C0] bg-[#FDF3F1] px-4 py-2.5 text-xs text-[#8B382E]">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Active Alerts & History */}
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#9A3F32]" />
                <Bilingual
                  en={`Detected Alerts (${visibleAlerts.length})`}
                  kn={`ಪತ್ತೆಯಾದ ಬೆಲೆ ಕುಸಿತ ಎಚ್ಚರಿಕೆಗಳು (${visibleAlerts.length})`}
                  enClassName="text-sm font-semibold text-[#1B3B24]"
                  knClassName="text-[11px]"
                />
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setOnlyFollowed((v) => !v)}
                  className={`rounded-lg border px-3 py-1 font-semibold ${
                    onlyFollowed
                      ? 'border-[#2F6B3F] bg-[#2F6B3F] text-white'
                      : 'border-[#D4CCB8] bg-white text-[#1B3B24]'
                  }`}
                >
                  Followed Crops Only
                </button>
                <button
                  type="button"
                  onClick={() => setShowAllHistory((v) => !v)}
                  className="rounded-lg border border-[#D4CCB8] bg-white px-3 py-1 font-semibold text-[#1B3B24]"
                >
                  {showAllHistory ? 'Showing Full History' : 'Unread Only'}
                </button>
              </div>
            </div>

            {loading ? (
              <div className="h-48 animate-pulse rounded-2xl bg-[#EFE6DA]" />
            ) : visibleAlerts.length === 0 ? (
              <div className="rounded-2xl border border-[#DFD8C8] bg-white p-8 text-center text-xs text-[#5A6D5E]">
                No price-drop alerts match your current filter.
              </div>
            ) : (
              visibleAlerts.map((alert) => {
                const isCrit = alert.severity === 'CRITICAL'
                const isSig = alert.severity === 'SIGNIFICANT'
                return (
                  <article
                    key={alert.id}
                    className={`rounded-2xl border bg-white/95 p-5 shadow-xs transition hover:shadow-md ${
                      isCrit
                        ? 'border-[#DFAFA7]'
                        : isSig
                          ? 'border-[#E6CFA6]'
                          : 'border-[#DCE2D6]'
                    } ${alert.is_read ? 'opacity-80' : ''}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                              isCrit
                                ? 'bg-[#9A3F32] text-white'
                                : isSig
                                  ? 'bg-[#C4862B] text-white'
                                  : 'bg-[#E8EFE9] text-[#2F6B3F]'
                            }`}
                          >
                            <AlertTriangle className="h-3 w-3" />
                            {alert.severity}
                          </span>
                          <span className="rounded-md border border-[#E2DAC8] bg-[#FAF8F2] px-2 py-0.5 text-[10px] font-medium text-[#5A6D5E]">
                            {alert.source}
                          </span>
                          {!alert.is_read && (
                            <span className="rounded-md bg-[#FDF1EF] px-2 py-0.5 text-[10px] font-semibold text-[#9A3F32]">
                              New
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2 text-base font-semibold text-[#1B3B24]">
                          {alert.commodity} — {alert.market_name} ({alert.district})
                        </h3>
                      </div>

                      <div className="text-right">
                        <div className="text-2xl font-bold text-[#9A3F32]">
                          {alert.pct_change}%
                        </div>
                        <div className="text-[11px] text-[#5A6D5E]">Price Movement</div>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F2] p-3 text-xs">
                      <div>
                        <div className="text-[10px] text-[#66756A]">
                          Previous ({alert.previous_date})
                        </div>
                        <div className="font-semibold text-[#1B3B24]">
                          ₹{alert.previous_price_per_kg}/kg
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#66756A]">
                          Latest ({alert.latest_date})
                        </div>
                        <div className="font-bold text-[#9A3F32]">
                          ₹{alert.latest_price_per_kg}/kg
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#66756A]">7-Day Baseline</div>
                        <div className="font-semibold text-[#1B3B24]">
                          ₹{alert.avg_7d_price_per_kg}/kg
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 text-xs text-[#3E5243]">
                      <strong>Suggested action · ಸಲಹೆ:</strong> {alert.suggested_action}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-3">
                      <div className="text-[11px] text-[#4A5E4F]">
                        {alert.matching_buyer_count} alternative buyers available
                        {alert.best_alternative_market
                          ? ` · Better market: ${alert.best_alternative_market} (₹${alert.best_alternative_price_per_kg}/kg)`
                          : ''}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {!alert.is_read && (
                          <button
                            type="button"
                            onClick={() => void handleMarkRead(alert.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D4CCB8] bg-white px-3 py-1.5 text-xs font-medium text-[#1B3B24] hover:border-[#2F6B3F]"
                          >
                            <Check className="h-3.5 w-3.5 text-[#2F6B3F]" />
                            <span>Mark Read</span>
                          </button>
                        )}
                        {onRescueCrop && (
                          <button
                            type="button"
                            onClick={() => onRescueCrop(alert.commodity, alert.district)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F6B3F] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#235230]"
                          >
                            <span>Find Alternative Buyers</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })
            )}
          </div>

          {/* Right: Follow Crops & Configurable Thresholds */}
          <aside className="lg:col-span-4">
            <form
              onSubmit={handleSavePrefsAndEvaluate}
              className="rounded-2xl border border-[#DFD8C8] bg-white/95 p-5 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#2F6B3F]" />
                <Bilingual
                  en="Follow Crops & Thresholds"
                  kn="ಬೆಳೆಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆ ಮಿತಿ"
                  enClassName="text-sm font-semibold text-[#1B3B24]"
                  knClassName="text-[11px]"
                />
              </div>

              <div className="mt-4">
                <div className="text-xs font-semibold text-[#3C5040]">
                  Followed Crops · ಅನುಸರಿಸುವ ಬೆಳೆಗಳು
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {WATCHABLE_CROPS.map((crop) => {
                    const active = prefs.followed_crops.includes(crop)
                    return (
                      <button
                        key={crop}
                        type="button"
                        onClick={() => toggleFollowedCrop(crop)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          active
                            ? 'border-[#2F6B3F] bg-[#2F6B3F] text-white'
                            : 'border-[#D4CCB8] bg-[#FAF8F2] text-[#1B3B24]'
                        }`}
                      >
                        {crop}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <div className="text-xs font-semibold text-[#3C5040]">
                  Demo Alert Thresholds (% drop)
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label className="block text-[10px] text-[#5A6D5E]">Watch %</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={prefs.watch_pct}
                      onChange={(e) =>
                        setPrefs({ ...prefs, watch_pct: Number(e.target.value) || 5 })
                      }
                      className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#5A6D5E]">Sig %</label>
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={prefs.significant_pct}
                      onChange={(e) =>
                        setPrefs({ ...prefs, significant_pct: Number(e.target.value) || 10 })
                      }
                      className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#5A6D5E]">Critical %</label>
                    <input
                      type="number"
                      min={5}
                      max={80}
                      value={prefs.critical_pct}
                      onChange={(e) =>
                        setPrefs({ ...prefs, critical_pct: Number(e.target.value) || 20 })
                      }
                      className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 font-semibold"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={evaluating}
                className="mt-5 w-full rounded-xl bg-[#2F6B3F] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#235230] disabled:opacity-60"
              >
                Save Preferences &amp; Re-evaluate
              </button>
            </form>
          </aside>
        </div>
      </div>
    </section>
  )
}
