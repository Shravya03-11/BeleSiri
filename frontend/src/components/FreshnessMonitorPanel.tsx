import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Droplets,
  Leaf,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  X,
} from 'lucide-react'
import {
  api,
  type ConsignmentFreshnessHistory,
  type FreshnessEstimateBundle,
  type FreshnessStatus,
  type PortalRole,
} from '../api/client'
import { Bilingual } from './Bilingual'

export const FRESHNESS_BADGE: Record<
  FreshnessStatus,
  { en: string; kn: string; cls: string }
> = {
  FRESH: {
    en: 'Fresh',
    kn: 'ಬಹಳ ತಾಜಾ',
    cls: 'bg-[#E8F4EC] text-[#1F6E43] border-[#BBDDC6]',
  },
  GOOD: {
    en: 'Good',
    kn: 'ಉತ್ತಮ',
    cls: 'bg-[#EFF7F0] text-[#2F6B3F] border-[#C6DEC8]',
  },
  FRESHNESS_DECLINING: {
    en: 'Freshness Declining',
    kn: 'ತಾಜಾತನ ಕಡಿಮೆಯಾಗುತ್ತಿದೆ',
    cls: 'bg-[#FFF5DE] text-[#9A6208] border-[#EBD3A0]',
  },
  USE_OR_DISPATCH_SOON: {
    en: 'Use / Dispatch Soon',
    kn: 'ಶೀಘ್ರ ಬಳಸಿ / ರವಾನಿಸಿ',
    cls: 'bg-[#FDEEE6] text-[#B54708] border-[#F0C6AD]',
  },
  HIGH_SPOILAGE_RISK: {
    en: 'High Spoilage Risk',
    kn: 'ಹಾಳಾಗುವ ಅಪಾಯ ಹೆಚ್ಚು',
    cls: 'bg-red-50 text-red-700 border-red-200',
  },
  SPOILED_REJECTED: {
    en: 'Spoiled / Rejected',
    kn: 'ಹಾಳಾಗಿದೆ / ತಿರಸ್ಕೃತ',
    cls: 'bg-red-100 text-red-800 border-red-300',
  },
}

interface FreshnessMonitorPanelProps {
  listingId: number | null
  role: PortalRole
  actorName?: string
  onClose?: () => void
  onUpdated?: () => void
}

export function FreshnessMonitorPanel({
  listingId,
  role,
  actorName = 'BeleSiri User',
  onClose,
  onUpdated,
}: FreshnessMonitorPanelProps) {
  const [bundle, setBundle] = useState<FreshnessEstimateBundle | null>(null)
  const [history, setHistory] = useState<ConsignmentFreshnessHistory | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Storage condition form
  const [storageType, setStorageType] = useState('Hydro-cooled cold room')
  const [tempC, setTempC] = useState('4')
  const [humidityPct, setHumidityPct] = useState('92')
  const [packagingType, setPackagingType] = useState('Ventilated perforated crates')
  const [savingStorage, setSavingStorage] = useState(false)

  const loadData = async (id: number) => {
    setLoading(true)
    setError(null)
    try {
      const [est, hist] = await Promise.all([
        api.getFreshnessEstimate(id),
        api.getConsignmentFreshnessHistory(id),
      ])
      setBundle(est)
      setHistory(hist)
      if (est.storage_condition) {
        setStorageType(est.storage_condition.storage_type)
        if (est.storage_condition.temperature_c !== null) {
          setTempC(String(est.storage_condition.temperature_c))
        }
        if (est.storage_condition.humidity_pct !== null) {
          setHumidityPct(String(est.storage_condition.humidity_pct))
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load freshness monitor')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (listingId) void loadData(listingId)
  }, [listingId])

  if (!listingId) return null

  const handleSaveStorage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!listingId) return
    setSavingStorage(true)
    setError(null)
    try {
      const allowedRole = role === 'hub_operator' ? 'hub_operator' : 'farmer'
      await api.recordStorageConditions(
        {
          listing_id: listingId,
          storage_type: storageType,
          temperature_c: tempC ? Number(tempC) : null,
          humidity_pct: humidityPct ? Number(humidityPct) : null,
          packaging_type: packagingType,
          sensor_or_manual: 'MANUAL_LOGGED',
          recorded_by: actorName,
        },
        allowedRole
      )
      await loadData(listingId)
      onUpdated?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save storage condition')
    } finally {
      setSavingStorage(false)
    }
  }

  const handleReassess = async () => {
    if (!listingId) return
    setLoading(true)
    try {
      await api.reassessFreshness({
        listing_id: listingId,
        actor_role: role,
        actor_name: actorName,
        notes: 'Manual freshness reassessment triggered from BeleSiri Freshness Monitor',
      })
      await loadData(listingId)
      onUpdated?.()
    } finally {
      setLoading(false)
    }
  }

  const badge = bundle
    ? FRESHNESS_BADGE[bundle.assessment.freshness_status] ?? FRESHNESS_BADGE.GOOD
    : FRESHNESS_BADGE.GOOD

  return (
    <div className="space-y-4 rounded-2xl border border-[#D4CCB8] bg-[#FAF8F2] p-5 shadow-md">
      <div className="flex items-start justify-between gap-3 border-b border-[#E3DCC9] pb-3.5">
        <div className="flex items-center gap-2">
          <Leaf className="h-5 w-5 text-[#2F6B3F]" />
          <Bilingual
            en="BeleSiri Freshness Monitor"
            kn="ಬೆಳೆಸಿರಿ ತಾಜಾತನ ಮೇಲ್ವಿಚಾರಣೆ"
            enClassName="text-base font-bold text-[#1B3B24]"
            knClassName="text-xs font-medium text-[#2F6B3F]"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleReassess()}
            className="inline-flex items-center gap-1 rounded-xl border border-[#2F6B3F] bg-white px-3 py-1.5 text-xs font-semibold text-[#2F6B3F]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Reassess
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D4CCB8] bg-white p-1.5 text-[#46634D]"
              aria-label="Close Freshness Monitor"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {bundle && (
        <div className="space-y-4">
          {/* Core Freshness Report Card */}
          <div className="rounded-2xl border border-[#E3DCC9] bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#6A7F6E]">
                  {bundle.listing.tracking_id || `BS-TRK-${bundle.listing.id}`} · {bundle.crop_metadata.category}
                </p>
                <h3 className="text-lg font-bold text-[#1B3B24]">
                  {bundle.crop_metadata.commodity} Freshness Report ({bundle.listing.quantity_kg} kg)
                </h3>
                <p className="text-xs text-[#46634D]">
                  Harvested: {bundle.harvest_record?.harvest_datetime?.slice(0, 16).replace('T', ' ') || bundle.listing.harvest_date} · Listed: {bundle.listing.created_at.slice(0, 10)}
                </p>
              </div>
              <span className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${badge.cls}`}>
                {badge.en} · {badge.kn}
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#FAF8F2] p-3 text-xs">
                <span className="text-[10px] font-semibold uppercase text-[#6A7F6E]">
                  Estimated Remaining Window
                </span>
                <p className="mt-1 text-sm font-bold text-[#1B3B24]">
                  {bundle.assessment.estimated_usable_window_text}
                </p>
                <p className="text-[11px] text-[#46634D]">
                  Certainty: <strong>{bundle.assessment.confidence_level}</strong> (Not a guaranteed expiry)
                </p>
              </div>

              <div className="rounded-xl bg-[#FAF8F2] p-3 text-xs">
                <span className="text-[10px] font-semibold uppercase text-[#6A7F6E]">
                  Spoilage Risk &amp; Temp Reference
                </span>
                <p className="mt-1 text-sm font-bold text-[#1B3B24]">
                  {bundle.assessment.spoilage_risk} RISK
                </p>
                <p className="text-[11px] text-[#46634D]">
                  Optimal: {bundle.crop_metadata.recommended_temp_min_c}–{bundle.crop_metadata.recommended_temp_max_c}°C ·{' '}
                  {bundle.crop_metadata.recommended_humidity_min_pct}–{bundle.crop_metadata.recommended_humidity_max_pct}% RH
                </p>
              </div>

              <div className="rounded-xl bg-[#FAF8F2] p-3 text-xs">
                <span className="text-[10px] font-semibold uppercase text-[#6A7F6E]">
                  Recommended Action · ಸಲಹೆ
                </span>
                <p className="mt-1 text-xs font-semibold text-[#2F6B3F]">
                  {bundle.assessment.recommended_action}
                </p>
                <p className="mt-1 flex items-center gap-1 text-[10px] text-[#6A7F6E]">
                  <Clock className="h-3 w-3" />
                  {new Date(bundle.assessment.assessed_at).toLocaleString()}
                </p>
              </div>
            </div>

            <p className="mt-3 rounded-xl border border-[#E3DCC9] bg-[#F5F9F5] p-3 text-xs text-[#26472E]">
              <strong>Methodology &amp; Uncertainty:</strong> {bundle.assessment.explanation}{' '}
              <span className="text-[11px] text-[#46634D]">
                (Ref: {bundle.crop_metadata.source_reference})
              </span>
            </p>
          </div>

          {/* Honest Distinction: AI Preliminary vs Human Hub Inspection vs Buyer Acceptance */}
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-[#DCE5D5] bg-white p-3.5 text-xs">
              <p className="font-bold text-[#1B3B24]">1. AI Preliminary Visual</p>
              {bundle.comparison.ai_preliminary ? (
                <div className="mt-1 space-y-0.5 text-[#46634D]">
                  <p>
                    Crop: <strong>{bundle.comparison.ai_preliminary.detected_crop}</strong> ({bundle.comparison.ai_preliminary.confidence_pct}%)
                  </p>
                  <p>Condition: {bundle.comparison.ai_preliminary.visible_condition}</p>
                  <p>Prelim Grade: {bundle.comparison.ai_preliminary.preliminary_grade || 'Uncertain'}</p>
                </div>
              ) : (
                <p className="mt-1 text-[#7C8C7E]">No AI Crop Vision scan uploaded yet.</p>
              )}
            </div>

            <div className="rounded-xl border border-[#DCE5D5] bg-white p-3.5 text-xs">
              <p className="font-bold text-[#1B3B24]">2. Human Hub Inspection</p>
              {bundle.comparison.human_hub_inspection ? (
                <div className="mt-1 space-y-0.5 text-[#46634D]">
                  <p>
                    Certified Grade:{' '}
                    <strong className="text-[#1F6E43]">
                      {bundle.comparison.human_hub_inspection.assigned_grade}
                    </strong>{' '}
                    ({bundle.comparison.human_hub_inspection.inspection_code})
                  </p>
                  <p>Inspector: {bundle.comparison.human_hub_inspection.inspector_name}</p>
                  <p>Spoilage measured: {bundle.comparison.human_hub_inspection.spoilage_pct}%</p>
                </div>
              ) : (
                <p className="mt-1 text-[#7C8C7E]">Awaiting authorized hub inspector confirmation.</p>
              )}
            </div>

            <div className="rounded-xl border border-[#DCE5D5] bg-white p-3.5 text-xs">
              <p className="font-bold text-[#1B3B24]">3. Buyer Acceptance</p>
              {bundle.comparison.buyer_acceptance ? (
                <div className="mt-1 space-y-0.5 text-[#46634D]">
                  <p>
                    Status: <strong>{bundle.comparison.buyer_acceptance.decision}</strong>
                  </p>
                  {bundle.comparison.buyer_acceptance.reason && (
                    <p>Notes: {bundle.comparison.buyer_acceptance.reason}</p>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-[#7C8C7E]">Pending buyer quality review.</p>
              )}
            </div>
          </div>

          {/* Active Spoilage Alerts on this Lot */}
          {bundle.alerts.length > 0 && (
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-bold">
                <ShieldAlert className="h-4 w-4" />
                Active Freshness Alerts · ತಾಜಾತನ ಎಚ್ಚರಿಕೆಗಳು
              </p>
              {bundle.alerts.map((al) => (
                <div key={al.id} className="rounded-lg bg-white/80 p-2.5">
                  <div className="flex justify-between font-semibold">
                    <span>{al.alert_type.replace(/_/g, ' ')} ({al.severity})</span>
                    <span className="text-[10px] text-[#6A7F6E]">
                      {new Date(al.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-0.5">{al.reason} <strong>{al.recommended_action}</strong></p>
                </div>
              ))}
            </div>
          )}

          {/* Storage Condition Logger (Farmer or Hub Operator) */}
          {(role === 'farmer' || role === 'hub_operator') && (
            <form
              onSubmit={handleSaveStorage}
              className="rounded-xl border border-[#E3DCC9] bg-white p-4"
            >
              <Bilingual
                en="Record Actual Storage & Temperature Conditions"
                kn="ಶೇಖರಣಾ ಸ್ಥಿತಿ ಮತ್ತು ತಾಪಮಾನ ದಾಖಲಿಸಿ"
                enClassName="text-xs font-bold text-[#1B3B24]"
                knClassName="text-[11px]"
              />
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-5">
                <div>
                  <label className="text-[10px] font-semibold text-[#46634D]">Storage Type</label>
                  <select
                    value={storageType}
                    onChange={(e) => setStorageType(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2 py-1.5 text-xs"
                  >
                    <option>Hydro-cooled cold room</option>
                    <option>Ambient shaded crates</option>
                    <option>Ventilated cold bay</option>
                    <option>Reefer insulated van</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-[#46634D]">Packaging</label>
                  <input
                    type="text"
                    value={packagingType}
                    onChange={(e) => setPackagingType(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#46634D]">
                    <Thermometer className="h-3 w-3" /> Temp (°C)
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    value={tempC}
                    onChange={(e) => setTempC(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#46634D]">
                    <Droplets className="h-3 w-3" /> Humidity (%)
                  </label>
                  <input
                    type="number"
                    step={1}
                    value={humidityPct}
                    onChange={(e) => setHumidityPct(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2 py-1.5 text-xs"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={savingStorage}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-[#2F6B3F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#235230]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {savingStorage ? 'Saving...' : 'Update & Recalculate'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Freshness & Inspection History Timeline */}
          {history && history.inspection_history.length > 0 && (
            <div className="rounded-xl border border-[#E3DCC9] bg-white p-4">
              <Bilingual
                en="Dynamic Freshness & Verification Audit Log"
                kn="ತಾಜಾತನ ಮರುಮೌಲ್ಯಮಾಪನ ಮತ್ತು ಪರಿಶೀಲನೆ ಇತಿಹಾಸ"
                enClassName="text-xs font-bold text-[#1B3B24]"
                knClassName="text-[10px]"
              />
              <div className="mt-2 space-y-2">
                {history.inspection_history.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-2 text-xs"
                  >
                    <div>
                      <span className="rounded bg-[#FAF8F2] px-1.5 py-0.5 text-[10px] font-bold text-[#2F6B3F]">
                        {item.event_source}
                      </span>{' '}
                      <span className="font-medium text-[#1B3B24]">{item.summary}</span>
                    </div>
                    <span className="text-[10px] text-[#6A7F6E]">
                      {item.actor_name} · {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
