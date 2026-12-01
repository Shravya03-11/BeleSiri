import { useEffect, useState } from 'react'
import { CheckCircle2, ClipboardCheck, ShieldAlert, X, XCircle } from 'lucide-react'
import { api, type PortalRole, type QualityReportDetail } from '../api/client'
import { Bilingual } from './Bilingual'

interface QualityReportModalProps {
  listingId: number | null
  role: PortalRole
  buyerName?: string
  onClose: () => void
  onDecisionSaved?: () => void
}

const GRADE_STYLE: Record<string, string> = {
  A: 'bg-[#E8F4EC] text-[#1F6E43] border-[#BBDDC6]',
  B: 'bg-[#FFF5DE] text-[#9A6208] border-[#EBD3A0]',
  C: 'bg-[#FDEEE6] text-[#B54708] border-[#F0C6AD]',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
}

export function QualityReportModal({
  listingId,
  role,
  buyerName = 'Registered Buyer',
  onClose,
  onDecisionSaved,
}: QualityReportModalProps) {
  const [detail, setDetail] = useState<QualityReportDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadReport = async (id: number) => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.getQualityReportDetail(id)
      setDetail(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No quality inspection recorded yet for this lot')
      setDetail(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (listingId) {
      void loadReport(listingId)
    }
  }, [listingId])

  if (!listingId) return null

  const handleDecision = async (decision: 'ACCEPTED' | 'REINSPECT_REQUESTED' | 'REJECTED') => {
    if (!detail) return
    if (decision === 'REJECTED' && !reason.trim()) {
      setError('Please enter a brief reason before rejecting the grade.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await api.submitQualityDecision({
        listing_id: detail.listing_id,
        inspection_id: detail.latest_report.id,
        buyer_name: buyerName,
        decision,
        reason: reason.trim(),
      })
      await loadReport(detail.listing_id)
      onDecisionSaved?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save quality decision')
    } finally {
      setSubmitting(false)
    }
  }

  const report = detail?.latest_report

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B3B24]/45 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#D4CCB8] bg-[#FAF8F2] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E3DCC9] pb-4">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="h-5 w-5 text-[#2F6B3F]" />
            <Bilingual
              en={`Quality Inspection Report · Listing #${listingId}`}
              kn={`ಗುಣಮಟ್ಟ ತಪಾಸಣೆ ವರದಿ · ಪಟ್ಟಿ #${listingId}`}
              enClassName="text-lg font-bold text-[#1B3B24]"
              knClassName="text-xs font-medium text-[#2F6B3F]"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#D4CCB8] bg-white p-1.5 text-[#46634D] hover:text-[#1B3B24]"
            aria-label="Close Quality Report"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <p className="py-8 text-center text-sm text-[#46634D]">
            Loading inspection report... / ತಪಾಸಣೆ ವರದಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ...
          </p>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            {error}
          </div>
        )}

        {report && !loading && (
          <div className="mt-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E3DCC9] bg-white p-4">
              <div>
                <p className="font-mono text-xs font-semibold text-[#46634D]">
                  {report.inspection_code} · {report.hub_name}
                </p>
                <p className="mt-0.5 text-base font-bold text-[#1B3B24]">
                  {report.commodity} · {report.quantity_received_kg} kg received
                </p>
                <p className="text-xs text-[#46634D]">
                  Inspector: {report.inspector_name} · {new Date(report.inspected_at).toLocaleString()}
                </p>
              </div>
              <div className="text-right">
                <span
                  className={`inline-block rounded-xl border px-3.5 py-1.5 text-sm font-bold ${
                    GRADE_STYLE[report.assigned_grade] ?? 'bg-slate-100 text-slate-700'
                  }`}
                >
                  Grade {report.assigned_grade}
                </span>
                <p className="mt-1 text-[11px] font-semibold text-[#46634D]">
                  Buyer status: {report.buyer_decision.replace(/_/g, ' ')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { en: 'Condition', kn: 'ಸ್ಥಿತಿ', val: report.condition },
                { en: 'Freshness', kn: 'ತಾಜಾತನ', val: report.freshness },
                { en: 'Size / Uniformity', kn: 'ಗಾತ್ರ ಮತ್ತು ಏಕರೂಪತೆ', val: report.size_uniformity },
                { en: 'Colour & Appearance', kn: 'ಬಣ್ಣ ಮತ್ತು ನೋಟ', val: report.colour_appearance },
                { en: 'Visible Damage %', kn: 'ಹಾನಿ ಪ್ರಮಾಣ %', val: `${report.visible_damage_pct}%` },
                { en: 'Spoilage %', kn: 'ಹಾಳಾದ ಪ್ರಮಾಣ %', val: `${report.spoilage_pct}%` },
              ].map((m) => (
                <div key={m.en} className="rounded-xl border border-[#E3DCC9] bg-white p-3">
                  <Bilingual
                    en={m.en}
                    kn={m.kn}
                    enClassName="text-[11px] font-semibold text-[#6A7F6E]"
                    knClassName="text-[10px]"
                  />
                  <p className="mt-1 text-sm font-bold text-[#1B3B24]">{m.val}</p>
                </div>
              ))}
            </div>

            {report.notes && (
              <div className="rounded-xl border border-[#E3DCC9] bg-white p-3.5 text-xs text-[#1B3B24]">
                <span className="font-semibold text-[#46634D]">Inspector Notes / ತಪಾಸಕರ ಟಿಪ್ಪಣಿ: </span>
                {report.notes}
              </div>
            )}

            {report.photo_data_url && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#46634D]">
                  Inspection Photo / ತಪಾಸಣೆ ಫೋಟೋ
                </p>
                <img
                  src={report.photo_data_url}
                  alt="Quality inspection evidence"
                  className="max-h-56 w-full rounded-xl border border-[#E3DCC9] object-cover"
                />
              </div>
            )}

            {/* Buyer Accept / Re-inspect / Reject Controls */}
            {role === 'buyer' && (
              <div className="rounded-xl border border-[#D4CCB8] bg-white p-4">
                <Bilingual
                  en="Buyer Quality Decision"
                  kn="ಖರೀದಿದಾರರ ಗುಣಮಟ್ಟ ನಿರ್ಧಾರ"
                  enClassName="text-sm font-bold text-[#1B3B24]"
                  knClassName="text-[11px] font-medium text-[#2F6B3F]"
                />
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional remark or rejection reason / ಟಿಪ್ಪಣಿ ಅಥವಾ ಕಾರಣ..."
                  className="mt-2.5 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2 text-xs text-[#1B3B24]"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('ACCEPTED')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F6B3F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#235230] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <Bilingual en="Accept Grade" kn="ಶ್ರೇಣಿ ಒಪ್ಪಿ" inline knClassName="text-white/85" />
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('REINSPECT_REQUESTED')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C58F1E] bg-[#FFF5DE] px-3.5 py-2 text-xs font-semibold text-[#8C5806] hover:bg-[#FDEBC1] disabled:opacity-50"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <Bilingual en="Request Reinspection" kn="ಮರುಪರಿಶೀಲನೆ ಕೇಳಿ" inline />
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('REJECTED')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <Bilingual en="Reject with Reason" kn="ಕಾರಣದೊಂದಿಗೆ ತಿರಸ್ಕರಿಸಿ" inline />
                  </button>
                </div>
              </div>
            )}

            {/* Audit Trail */}
            {detail && detail.audit_trail.length > 0 && (
              <div className="rounded-xl border border-[#E3DCC9] bg-white p-4">
                <Bilingual
                  en="Quality Audit Trail"
                  kn="ಗುಣಮಟ್ಟ ಪರಿಶೀಲನಾ ಇತಿಹಾಸ"
                  enClassName="text-xs font-bold text-[#1B3B24]"
                  knClassName="text-[10px]"
                />
                <div className="mt-2 space-y-2">
                  {detail.audit_trail.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EAE0] pt-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[#1B3B24]">{a.action}</span>{' '}
                        <span className="text-[#46634D]">by {a.actor_name} ({a.actor_role})</span>
                        {a.details && <p className="text-[11px] text-[#35533C]">{a.details}</p>}
                      </div>
                      <span className="text-[11px] text-[#7C8C7E]">
                        {new Date(a.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
