import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  RefreshCw,
  Search,
  Truck,
  UserCheck,
} from 'lucide-react'
import {
  api,
  type ConsignmentTrackingResponse,
  type FarmerListing,
  type PortalRole,
} from '../api/client'
import { Bilingual } from './Bilingual'

const STAGE_KN: Record<string, string> = {
  PRODUCE_LISTED: 'ಬೆಳೆ ಪಟ್ಟಿ ಮಾಡಲಾಗಿದೆ',
  COLLECTION_SCHEDULED: 'ಸಂಗ್ರಹಣೆ ಸಮಯ ನಿಗದಿಯಾಗಿದೆ',
  COLLECTED: 'ಕೇಂದ್ರದಲ್ಲಿ ಸಂಗ್ರಹಿಸಲಾಗಿದೆ',
  QUALITY_INSPECTION: 'ಗುಣಮಟ್ಟ ಪರಿಶೀಲನೆ',
  GRADING_COMPLETED: 'ಶ್ರೇಣೀಕರಣ ಪೂರ್ಣಗೊಂಡಿದೆ',
  BUYER_REVIEW: 'ಖರೀದಿದಾರರ ಪರಿಶೀಲನೆ',
  BUYER_DECISION: 'ಒಪ್ಪಿಗೆ / ತಿರಸ್ಕಾರ',
  READY_FOR_DISPATCH: 'ರವಾನೆಗೆ ಸಿದ್ಧವಾಗಿದೆ',
  IN_TRANSIT: 'ಸಾಗಣೆಯಲ್ಲಿದೆ',
  DELIVERED: 'ಖರೀದಿದಾರರಿಗೆ ತಲುಪಿದೆ',
  FINAL_QUALITY_CONFIRMATION: 'ಅಂತಿಮ ಗುಣಮಟ್ಟ ದೃಢೀಕರಣ',
  PAYMENT_PROCESSING: 'ಪಾವತಿ ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿದೆ',
  PAYMENT_COMPLETED: 'ಪಾವತಿ ಪೂರ್ಣಗೊಂಡಿದೆ',
}

interface TrackProduceTimelineProps {
  listings: FarmerListing[]
  initialIdentifier?: string | number | null
  role: PortalRole
  actorName: string
  onOpenQualityReport?: (listingId: number) => void
}

export function TrackProduceTimeline({
  listings,
  initialIdentifier,
  role,
  actorName,
  onOpenQualityReport,
}: TrackProduceTimelineProps) {
  const defaultId =
    initialIdentifier ||
    listings.find((l) => Boolean(l.tracking_id))?.tracking_id ||
    listings[0]?.id ||
    ''

  const [lookupInput, setLookupInput] = useState(String(defaultId))
  const [tracking, setTracking] = useState<ConsignmentTrackingResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [advancingStage, setAdvancingStage] = useState(false)
  const [nextStageKey, setNextStageKey] = useState('READY_FOR_DISPATCH')
  const [milestoneNote, setMilestoneNote] = useState('')
  const [milestoneLoc, setMilestoneLoc] = useState('Chikkaballapur Collection Hub')

  const loadTracking = async (identifier: string | number) => {
    if (!identifier) return
    setLoading(true)
    setError(null)
    try {
      const res = await api.getConsignmentTracking(identifier)
      setTracking(res)
      const currentIdx = res.all_stages.findIndex((s) => s.key === res.listing.current_stage)
      if (currentIdx >= 0 && currentIdx + 1 < res.all_stages.length) {
        setNextStageKey(res.all_stages[currentIdx + 1].key)
      }
      if (res.hub?.name) {
        setMilestoneLoc(res.hub.name)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate tracking ID')
      setTracking(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (defaultId) {
      setLookupInput(String(defaultId))
      void loadTracking(defaultId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialIdentifier])

  const handleAdvanceMilestone = async () => {
    if (!tracking) return
    setAdvancingStage(true)
    setError(null)
    try {
      await api.updateConsignmentStatus(
        tracking.listing.tracking_id || tracking.listing.id,
        {
          stage_key: nextStageKey,
          actor_name: actorName || 'BeleSiri Operator',
          location_name: milestoneLoc || tracking.listing.location_name,
          notes: milestoneNote,
        },
        role
      )
      setMilestoneNote('')
      await loadTracking(tracking.listing.tracking_id || tracking.listing.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update milestone')
    } finally {
      setAdvancingStage(false)
    }
  }

  const completedMap = new Map(
    (tracking?.events ?? []).map((ev) => [ev.stage_key, ev])
  )
  const currentStageIndex =
    tracking?.all_stages.findIndex((s) => s.key === tracking.listing.current_stage) ?? -1

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Bilingual
              en="Track My Produce — 13-Stage End-to-End Traceability"
              kn="ನನ್ನ ಬೆಳೆ ಟ್ರ್ಯಾಕಿಂಗ್ — 13 ಹಂತಗಳ ಸಂಪೂರ್ಣ ಪತ್ತೆಹಚ್ಚುವಿಕೆ"
              enClassName="text-lg font-bold text-[#1B3B24]"
              knClassName="text-xs font-medium text-[#2F6B3F]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={lookupInput}
              onChange={(e) => {
                setLookupInput(e.target.value)
                void loadTracking(e.target.value)
              }}
              className="rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs font-semibold text-[#1B3B24]"
            >
              {listings.map((l) => (
                <option key={l.id} value={l.tracking_id || String(l.id)}>
                  {(l.tracking_id || `BS-TRK-${String(l.id).padStart(4, '0')}`)} · {l.crop_name} ({l.quantity_kg} kg)
                </option>
              ))}
            </select>

            <div className="flex items-center overflow-hidden rounded-xl border border-[#D4CCB8] bg-white">
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="BS-TRK-0001 or Listing ID"
                className="w-40 px-3 py-2 text-xs text-[#1B3B24] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void loadTracking(lookupInput.trim())}
                className="inline-flex items-center gap-1 bg-[#2F6B3F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#235230]"
              >
                <Search className="h-3.5 w-3.5" />
                Track
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        {loading && (
          <div className="mt-4 flex items-center gap-2 text-xs text-[#46634D]">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <Bilingual en="Loading consignment timeline..." kn="ಸರಕು ಟೈಮ್‌ಲೈನ್ ಲೋಡ್ ಆಗುತ್ತಿದೆ..." inline />
          </div>
        )}

        {tracking && !loading && (
          <div className="mt-5 space-y-5">
            {/* Summary Strip */}
            <div className="grid gap-3 rounded-xl border border-[#E3DCC9] bg-[#FAF8F2] p-4 sm:grid-cols-4">
              <div>
                <Bilingual
                  en="Tracking ID"
                  kn="ಟ್ರ್ಯಾಕಿಂಗ್ ಸಂಖ್ಯೆ"
                  enClassName="text-[11px] font-semibold uppercase tracking-wide text-[#6A7F6E]"
                  knClassName="text-[10px]"
                />
                <p className="mt-1 font-mono text-sm font-bold text-[#1B3B24]">
                  {tracking.listing.tracking_id || `BS-TRK-${String(tracking.listing.id).padStart(4, '0')}`}
                </p>
                <p className="text-[11px] text-[#46634D]">Listing #{tracking.listing.id}</p>
              </div>
              <div>
                <Bilingual
                  en="Produce & Farmer"
                  kn="ಬೆಳೆ ಮತ್ತು ರೈತ"
                  enClassName="text-[11px] font-semibold uppercase tracking-wide text-[#6A7F6E]"
                  knClassName="text-[10px]"
                />
                <p className="mt-1 text-sm font-bold text-[#1B3B24]">
                  {tracking.listing.crop_name} · {tracking.listing.quantity_kg} kg
                </p>
                <p className="text-[11px] text-[#46634D]">
                  {tracking.listing.farmer_name} ({tracking.listing.location_name})
                </p>
              </div>
              <div>
                <Bilingual
                  en="Assigned Collection Hub"
                  kn="ಸಂಗ್ರಹಣಾ ಕೇಂದ್ರ"
                  enClassName="text-[11px] font-semibold uppercase tracking-wide text-[#6A7F6E]"
                  knClassName="text-[10px]"
                />
                <p className="mt-1 text-sm font-bold text-[#1B3B24]">
                  {tracking.hub ? tracking.hub.name : 'Pending Hub Assignment'}
                </p>
                <p className="text-[11px] text-[#46634D]">
                  {tracking.hub ? `${tracking.hub.hub_code} · ${tracking.hub.district}` : 'Schedule via BeleSiri Hubs'}
                </p>
              </div>
              <div className="flex flex-col justify-between">
                <div>
                  <Bilingual
                    en="Current Stage"
                    kn="ಪ್ರಸ್ತುತ ಹಂತ"
                    enClassName="text-[11px] font-semibold uppercase tracking-wide text-[#6A7F6E]"
                    knClassName="text-[10px]"
                  />
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#E8F4EC] px-2.5 py-0.5 text-xs font-bold text-[#1F6E43]">
                    <Truck className="h-3 w-3" />
                    {tracking.listing.current_stage?.replace(/_/g, ' ') || 'PRODUCE LISTED'}
                  </span>
                </div>
                {onOpenQualityReport && (
                  <button
                    type="button"
                    onClick={() => onOpenQualityReport(tracking.listing.id)}
                    className="mt-2 self-start text-xs font-semibold text-[#2F6B3F] underline hover:text-[#1B3B24]"
                  >
                    View Quality Inspection · ಗುಣಮಟ್ಟ ವರದಿ ನೋಡಿ
                  </button>
                )}
              </div>
            </div>

            {/* Role Action Strip to log stage transition */}
            <div className="rounded-xl border border-[#D9E6DA] bg-[#F5F9F5] p-3.5">
              <div className="flex flex-wrap items-end gap-2.5">
                <div className="min-w-[190px] flex-1">
                  <Bilingual
                    en="Log Supply-Chain Milestone"
                    kn="ಮುಂದಿನ ಹಂತ ದಾಖಲಿಸಿ"
                    enClassName="text-xs font-semibold text-[#1B3B24]"
                    knClassName="text-[10px]"
                  />
                  <select
                    value={nextStageKey}
                    onChange={(e) => setNextStageKey(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1.5 text-xs text-[#1B3B24]"
                  >
                    {tracking.all_stages.map((st) => (
                      <option key={st.key} value={st.key}>
                        {st.index}. {st.label} ({STAGE_KN[st.key] ?? st.key})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-[160px] flex-1">
                  <label className="text-[11px] font-semibold text-[#46634D]">
                    Location / ಸ್ಥಳ
                  </label>
                  <input
                    type="text"
                    value={milestoneLoc}
                    onChange={(e) => setMilestoneLoc(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
                <div className="min-w-[200px] flex-1">
                  <label className="text-[11px] font-semibold text-[#46634D]">
                    Notes / ಟಿಪ್ಪಣಿ
                  </label>
                  <input
                    type="text"
                    value={milestoneNote}
                    onChange={(e) => setMilestoneNote(e.target.value)}
                    placeholder="Dispatch crate seal, gate scan, or handover note..."
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
                <button
                  type="button"
                  disabled={advancingStage}
                  onClick={() => void handleAdvanceMilestone()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F6B3F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#235230] disabled:opacity-50"
                >
                  <Package className="h-3.5 w-3.5" />
                  <Bilingual en="Record Stage" kn="ಹಂತ ಉಳಿಸಿ" inline knClassName="text-white/85" />
                </button>
              </div>
            </div>

            {/* 13-Stage Visual Timeline */}
            <div className="relative space-y-3 pl-4 before:absolute before:top-3 before:bottom-3 before:left-[23px] before:w-0.5 before:bg-[#E3DCC9]">
              {tracking.all_stages.map((stage, idx) => {
                const ev = completedMap.get(stage.key)
                const isDone = Boolean(ev) || idx <= currentStageIndex
                const isCurrent = stage.key === tracking.listing.current_stage

                return (
                  <div
                    key={stage.key}
                    className={`relative flex items-start gap-3 rounded-xl border p-3 transition ${
                      isCurrent
                        ? 'border-[#2F6B3F] bg-[#F2F8F3] shadow-sm'
                        : isDone
                          ? 'border-[#E3DCC9] bg-white'
                          : 'border-dashed border-[#E8E2D4] bg-[#FAF8F2]/60 opacity-75'
                    }`}
                  >
                    <div
                      className={`z-10 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                        isCurrent
                          ? 'border-[#2F6B3F] bg-[#2F6B3F] text-white'
                          : isDone
                            ? 'border-[#1F6E43] bg-[#E8F4EC] text-[#1F6E43]'
                            : 'border-[#D4CCB8] bg-white text-[#7C8C7E]'
                      }`}
                    >
                      {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : stage.index}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Bilingual
                          en={`${stage.index}. ${stage.label}`}
                          kn={STAGE_KN[stage.key] ?? stage.label}
                          enClassName="text-sm font-bold text-[#1B3B24]"
                          knClassName="text-[11px] font-medium text-[#2F6B3F]"
                        />
                        {ev ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F2] px-2 py-0.5 text-[11px] font-medium text-[#46634D]">
                            <Clock className="h-3 w-3" />
                            {new Date(ev.created_at).toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-[#7C8C7E]">
                            Pending · ಬಾಕಿ ಇದೆ
                          </span>
                        )}
                      </div>

                      {ev ? (
                        <div className="mt-1.5 space-y-1 text-xs text-[#35533C]">
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#46634D]">
                            <span className="inline-flex items-center gap-1">
                              <UserCheck className="h-3 w-3" />
                              {ev.actor_name} ({ev.actor_role})
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {ev.location_name}
                            </span>
                          </div>
                          {ev.notes && <p className="text-xs text-[#1B3B24]">{ev.notes}</p>}
                          {ev.next_expected_action && (
                            <p className="text-[11px] font-semibold text-[#2F6B3F]">
                              Next: {ev.next_expected_action}
                            </p>
                          )}
                          {ev.photo_data_url && (
                            <img
                              src={ev.photo_data_url}
                              alt={`Stage ${stage.label}`}
                              className="mt-1.5 h-16 w-24 rounded-lg border border-[#E3DCC9] object-cover"
                            />
                          )}
                        </div>
                      ) : (
                        stage.description && (
                          <p className="mt-1 text-[11px] text-[#6A7F6E]">{stage.description}</p>
                        )
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
