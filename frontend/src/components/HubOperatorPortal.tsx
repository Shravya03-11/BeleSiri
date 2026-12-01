import { useEffect, useState } from 'react'
import {
  Boxes,
  CalendarClock,
  Camera,
  ClipboardCheck,
  Leaf,
  MapPin,
  Radio,
  RefreshCw,
  Truck,
  Warehouse,
} from 'lucide-react'
import {
  api,
  type CollectionHub,
  type FarmerListing,
  type HubBooking,
  type HubInventoryItem,
  type HubStatus,
  type QualityInspectionReport,
  type VisionHistoryBundle,
} from '../api/client'
import { Bilingual } from './Bilingual'
import { CropVisionCard } from './CropVisionCard'
import { FreshnessMonitorPanel } from './FreshnessMonitorPanel'
import { HubsAndMap } from './HubsAndMap'
import { QualityReportModal } from './QualityReportModal'
import { TrackProduceTimeline } from './TrackProduceTimeline'

type HubTab = 'inspect' | 'capacity' | 'dispatch'

const HUB_LOCATIONS: Record<string, [number, number]> = {
  'Chikkaballapur Collection Hub': [13.4355, 77.7315],
  'Devanahalli Checkpost Milestone': [13.2466, 77.7116],
  'Yelahanka Junction': [13.1007, 77.5963],
  'Bengaluru Yeshwanthpur Gate': [13.0285, 77.5409],
  'Kolar Agri Logistics Node': [13.1362, 78.1291],
}

export function HubOperatorPortal() {
  const [tab, setTab] = useState<HubTab>('inspect')
  const [listings, setListings] = useState<FarmerListing[]>([])
  const [hubs, setHubs] = useState<CollectionHub[]>([])
  const [bookings, setBookings] = useState<HubBooking[]>([])
  const [inventory, setInventory] = useState<HubInventoryItem[]>([])
  const [reports, setReports] = useState<QualityInspectionReport[]>([])
  const [loading, setLoading] = useState(true)
  const [statusBanner, setStatusBanner] = useState<string | null>(null)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [inspectModalListingId, setInspectModalListingId] = useState<number | null>(null)

  // Inspection Form State
  const [listingId, setListingId] = useState<number>(0)
  const [hubId, setHubId] = useState<number>(1)
  const [qtyReceived, setQtyReceived] = useState<number>(200)
  const [condition, setCondition] = useState('Firm & clean')
  const [freshness, setFreshness] = useState('High')
  const [sizeUniformity, setSizeUniformity] = useState('Uniform')
  const [colourAppearance, setColourAppearance] = useState('Bright & fresh')
  const [damagePct, setDamagePct] = useState(2.0)
  const [spoilagePct, setSpoilagePct] = useState(0.5)
  const [moisturePct, setMoisturePct] = useState(86.0)
  const [overrideGrade, setOverrideGrade] = useState<string>('AUTO')
  const [inspectorName, setInspectorName] = useState('Mahesh Kumar (QC Lead)')
  const [qcNotes, setQcNotes] = useState('')
  const [qcPhoto, setQcPhoto] = useState('')
  const [criteriaPreview, setCriteriaPreview] = useState<Record<string, unknown> | null>(null)
  const [visionBundle, setVisionBundle] = useState<VisionHistoryBundle | null>(null)
  const [submittingQc, setSubmittingQc] = useState(false)

  // Shipment Location Form State
  const [shipListingId, setShipListingId] = useState<number>(0)
  const [shipMode, setShipMode] = useState<'MANUAL_MILESTONE' | 'GPS_LIVE'>('MANUAL_MILESTONE')
  const [shipPoint, setShipPoint] = useState('Devanahalli Checkpost Milestone')
  const [driverName, setDriverName] = useState('Ramesh Tempo (KA-40-A-8821)')
  const [speedKmh] = useState(40)
  const [etaMinutes, setEtaMinutes] = useState(35)

  const selectedListing = listings.find((l) => l.id === listingId) ?? listings[0]

  const loadAll = async () => {
    setLoading(true)
    try {
      const [lst, h, b, inv, qc] = await Promise.all([
        api.getListings({ includeSold: true }),
        api.getHubs(),
        api.getHubBookings(),
        api.getHubInventory(),
        api.getQualityReports(),
      ])
      setListings(lst)
      setHubs(h)
      setBookings(b)
      setInventory(inv)
      setReports(qc)
      if (!listingId && lst[0]) {
        setListingId(lst[0].id)
        setQtyReceived(lst[0].quantity_kg)
        setShipListingId(lst[0].id)
      }
      if (h[0] && !hubId) {
        setHubId(h[0].id)
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load hub operator data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!selectedListing) return
    setQtyReceived(selectedListing.quantity_kg)
    api
      .getQualityCriteria(selectedListing.crop_name)
      .then((res) => setCriteriaPreview(res.criteria))
      .catch(() => setCriteriaPreview(null))
    api
      .getVisionResults(selectedListing.id)
      .then(setVisionBundle)
      .catch(() => setVisionBundle(null))
  }, [selectedListing?.id, selectedListing?.crop_name])

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setQcPhoto(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmitInspection = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedListing) return
    setSubmittingQc(true)
    setStatusBanner(null)
    setErrorBanner(null)
    try {
      const created = await api.submitQualityInspection({
        listing_id: selectedListing.id,
        hub_id: hubId,
        commodity: selectedListing.crop_name,
        quantity_received_kg: qtyReceived,
        condition,
        freshness,
        size_uniformity: sizeUniformity,
        colour_appearance: colourAppearance,
        visible_damage_pct: damagePct,
        spoilage_pct: spoilagePct,
        moisture_pct: moisturePct,
        assigned_grade:
          overrideGrade === 'AUTO' ? null : (overrideGrade as 'A' | 'B' | 'C' | 'REJECTED'),
        photo_data_url: qcPhoto,
        inspector_name: inspectorName,
        notes: qcNotes,
      })
      setStatusBanner(
        `Quality Inspection ${created.inspection_code} saved: Grade ${created.assigned_grade} for ${created.commodity} (Buyer Review queued).`
      )
      setQcNotes('')
      await loadAll()
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Quality inspection failed')
    } finally {
      setSubmittingQc(false)
    }
  }

  const handleHubStatusChange = async (hub: CollectionHub, nextStatus: HubStatus, deltaCap = 0) => {
    setErrorBanner(null)
    setStatusBanner(null)
    try {
      const updatedCap = Math.max(0, Math.min(hub.daily_capacity_kg, hub.available_capacity_kg + deltaCap))
      await api.updateHubCapacity(hub.id, {
        available_capacity_kg: updatedCap,
        status: nextStatus,
      })
      setStatusBanner(`Updated ${hub.name} to ${nextStatus} (${Math.round(updatedCap)} kg open).`)
      await loadAll()
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to update hub capacity')
    }
  }

  const handleUpdateShipmentLocation = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!shipListingId) return
    setErrorBanner(null)
    setStatusBanner(null)
    const [lat, lng] = HUB_LOCATIONS[shipPoint] ?? [13.2466, 77.7116]
    try {
      const res = await api.updateShipmentLocation(
        {
          listing_id: shipListingId,
          mode: shipMode,
          lat,
          lng,
          location_label: shipPoint,
          speed_kmh: speedKmh,
          driver_name: driverName,
          eta_minutes: etaMinutes,
        },
        'hub_operator'
      )
      setStatusBanner(
        `Shipment ${res.tracking_id} updated (${res.mode}) at ${res.location_label}.`
      )
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to update shipment location')
    }
  }

  return (
    <div className="bg-agri-hub min-h-[calc(100vh-58px)] w-full overflow-x-hidden pb-12">
      <div className="mx-auto w-full max-w-7xl min-w-0 space-y-5 px-3 pt-4 sm:px-6 sm:pt-6">
        {/* Hero Role Banner */}
        <section className="rounded-3xl border border-[#DCE5D5] bg-[#FFFEFA]/92 p-4 shadow-sm backdrop-blur-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F4EC] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#1F6E43]">
                <Warehouse className="h-3.5 w-3.5" />
                BeleSiri Collection Hub & Quality Desk · ಸಂಗ್ರಹಣಾ ಕೇಂದ್ರ
              </span>
              <Bilingual
                en="Hub Intake, Quality Grading & Consignment Dispatch"
                kn="ಬೆಳೆ ಸ್ವೀಕಾರ, ಗುಣಮಟ್ಟ ಶ್ರೇಣೀಕರಣ ಮತ್ತು ರವಾನೆ ನಿರ್ವಹಣೆ"
                enClassName="text-2xl font-bold text-[#1B3B24] sm:text-3xl"
                knClassName="text-sm font-medium text-[#2F6B3F]"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl border border-[#E3DCC9] bg-[#FAF8F2] px-4 py-2.5">
                <p className="text-lg font-bold text-[#1B3B24]">{bookings.length}</p>
                <Bilingual en="Bookings" kn="ಬುಕಿಂಗ್‌ಗಳು" enClassName="text-[11px] font-semibold text-[#46634D]" knClassName="text-[10px]" />
              </div>
              <div className="rounded-2xl border border-[#E3DCC9] bg-[#FAF8F2] px-4 py-2.5">
                <p className="text-lg font-bold text-[#1B3B24]">{reports.length}</p>
                <Bilingual en="QC Reports" kn="ವರದಿಗಳು" enClassName="text-[11px] font-semibold text-[#46634D]" knClassName="text-[10px]" />
              </div>
              <div className="rounded-2xl border border-[#E3DCC9] bg-[#FAF8F2] px-4 py-2.5">
                <p className="text-lg font-bold text-[#1B3B24]">{hubs.length}</p>
                <Bilingual en="Active Hubs" kn="ಕೇಂದ್ರಗಳು" enClassName="text-[11px] font-semibold text-[#46634D]" knClassName="text-[10px]" />
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-[#ECE6D8] pt-4">
            {[
              { id: 'inspect' as HubTab, en: 'Quality Inspection & Grading', kn: 'ಗುಣಮಟ್ಟ ತಪಾಸಣೆ', icon: ClipboardCheck },
              { id: 'capacity' as HubTab, en: 'Hub Capacity, Bookings & Stock', kn: 'ಕೇಂದ್ರ ಸಾಮರ್ಥ್ಯ ಮತ್ತು ದಾಸ್ತಾನು', icon: Boxes },
              { id: 'dispatch' as HubTab, en: 'Dispatch, Live Map & Timeline', kn: 'ರವಾನೆ ಮತ್ತು ಟ್ರ್ಯಾಕಿಂಗ್', icon: Truck },
            ].map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#2F6B3F] text-white shadow-sm'
                      : 'border border-[#D4CCB8] bg-white text-[#1B3B24] hover:border-[#2F6B3F]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <Bilingual
                    en={item.en}
                    kn={item.kn}
                    inline
                    knClassName={active ? 'text-white/85' : 'text-[#46634D]'}
                  />
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => void loadAll()}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs font-semibold text-[#46634D] hover:text-[#1B3B24]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </section>

        {statusBanner && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            {statusBanner}
          </div>
        )}
        {errorBanner && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {errorBanner}
          </div>
        )}

        {/* TAB 1: QUALITY INSPECTION & GRADING */}
        {tab === 'inspect' && (
          <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleSubmitInspection}
              className="space-y-4 rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-5 shadow-sm lg:col-span-6"
            >
              <Bilingual
                en="Commodity-Specific Quality Inspection Form"
                kn="ಬೆಳೆ-ಆಧಾರಿತ ಗುಣಮಟ್ಟ ತಪಾಸಣೆ ನಮೂನೆ"
                enClassName="text-base font-bold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#2F6B3F]"
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">
                    Produce Listing / ಬೆಳೆ ಪಟ್ಟಿ
                  </label>
                  <select
                    value={listingId}
                    onChange={(e) => setListingId(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs text-[#1B3B24]"
                  >
                    {listings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {(l.tracking_id || `#${l.id}`)} · {l.crop_name} ({l.farmer_name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">
                    Collection Hub / ಸಂಗ್ರಹಣಾ ಕೇಂದ್ರ
                  </label>
                  <select
                    value={hubId}
                    onChange={(e) => setHubId(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs text-[#1B3B24]"
                  >
                    {hubs.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.hub_code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {criteriaPreview && (
                <div className="rounded-xl border border-[#D9E6DA] bg-[#F2F8F3] p-3 text-xs text-[#26472E]">
                  <p className="font-bold">
                    Grading Standard ({selectedListing?.crop_name}):
                  </p>
                  <p className="mt-0.5 text-[11px]">
                    Parameters checked: {Array.isArray(criteriaPreview.parameters) ? criteriaPreview.parameters.join(' · ') : 'Condition, Freshness, Damage %, Spoilage %'}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Received Qty (kg)</label>
                  <input
                    type="number"
                    min={1}
                    value={qtyReceived}
                    onChange={(e) => setQtyReceived(Number(e.target.value) || 1)}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Freshness / ತಾಜಾತನ</label>
                  <select
                    value={freshness}
                    onChange={(e) => setFreshness(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                  >
                    <option>High</option>
                    <option>Moderate</option>
                    <option>Low</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Condition / ಸ್ಥಿತಿ</label>
                  <input
                    type="text"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Damage % / ಹಾನಿ</label>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={100}
                    value={damagePct}
                    onChange={(e) => setDamagePct(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Spoilage % / ಕೊಳೆತ</label>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={100}
                    value={spoilagePct}
                    onChange={(e) => setSpoilagePct(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Moisture % / ತೇವಾಂಶ</label>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={100}
                    value={moisturePct}
                    onChange={(e) => setMoisturePct(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Uniformity / ಏಕರೂಪತೆ</label>
                  <input
                    type="text"
                    value={sizeUniformity}
                    onChange={(e) => setSizeUniformity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Colour / ಬಣ್ಣ</label>
                  <input
                    type="text"
                    value={colourAppearance}
                    onChange={(e) => setColourAppearance(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">
                    Grade Evaluation / ಶ್ರೇಣಿ ನಿರ್ಧಾರ
                  </label>
                  <select
                    value={overrideGrade}
                    onChange={(e) => setOverrideGrade(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                  >
                    <option value="AUTO">Auto-Evaluate from Criteria (Recommended)</option>
                    <option value="A">Grade A (Premium)</option>
                    <option value="B">Grade B (Standard)</option>
                    <option value="C">Grade C (Processing / Salvage)</option>
                    <option value="REJECTED">Rejected (Failed Spoilage / Quality)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">
                    Inspector Name / ತಪಾಸಕರ ಹೆಸರು
                  </label>
                  <input
                    type="text"
                    value={inspectorName}
                    onChange={(e) => setInspectorName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2 text-xs font-semibold text-[#1B3B24] hover:border-[#2F6B3F]">
                  <Camera className="h-3.5 w-3.5 text-[#2F6B3F]" />
                  <span>Upload Inspection Photo</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                {qcPhoto && <span className="text-[11px] font-medium text-[#1F6E43]">Photo attached</span>}
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#46634D]">Inspector Notes / ಟಿಪ್ಪಣಿ</label>
                <input
                  type="text"
                  value={qcNotes}
                  onChange={(e) => setQcNotes(e.target.value)}
                  placeholder="Crate condition, sorting remarks, or cold-room placement..."
                  className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={submittingQc || !selectedListing}
                className="w-full rounded-xl bg-[#2F6B3F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#235230] disabled:opacity-50"
              >
                {submittingQc
                  ? 'Recording Quality Inspection...'
                  : 'Complete Inspection & Assign Grade · ತಪಾಸಣೆ ದಾಖಲಿಸಿ'}
              </button>
            </form>

            {/* Recent Quality Reports */}
            <div className="space-y-3 rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-5 shadow-sm lg:col-span-6">
              <Bilingual
                en="Completed Quality Reports & Buyer Decisions"
                kn="ಪೂರ್ಣಗೊಂಡ ಗುಣಮಟ್ಟ ವರದಿಗಳು ಮತ್ತು ಖರೀದಿದಾರರ ನಿರ್ಧಾರ"
                enClassName="text-base font-bold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#2F6B3F]"
              />
              <div className="space-y-3">
                {reports.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[#E3DCC9] bg-[#FAF8F2] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[11px] font-bold text-[#46634D]">
                          {r.inspection_code} · Listing #{r.listing_id}
                        </span>
                        <h4 className="text-sm font-bold text-[#1B3B24]">
                          {r.commodity} ({r.quantity_received_kg} kg) · {r.hub_name}
                        </h4>
                      </div>
                      <span className="rounded-lg border border-[#BBDDC6] bg-[#E8F4EC] px-2.5 py-1 font-bold text-[#1F6E43]">
                        Grade {r.assigned_grade}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#46634D]">
                      <span>
                        Damage {r.visible_damage_pct}% · Spoilage {r.spoilage_pct}% · Buyer:{' '}
                        <strong className="text-[#1B3B24]">{r.buyer_decision}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectModalListingId(r.listing_id)}
                        className="font-semibold text-[#2F6B3F] underline"
                      >
                        Full Scorecard & Audit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {selectedListing && (
            <div className="space-y-5">
              {/* Compare Initial Farmer Photos & AI Screening vs New Hub Inspection */}
              <div className="rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-5 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Leaf className="h-4 w-4 text-[#2F6B3F]" />
                    <Bilingual
                      en={`AI Screening, Farmer Photos & Hub Re-Inspection · ${selectedListing.tracking_id || `#${selectedListing.id}`}`}
                      kn="ಎಐ ಪ್ರಾಥಮಿಕ ವರದಿ, ರೈತರ ಫೋಟೋ ಮತ್ತು ಕೇಂದ್ರದ ಮರುಪರಿಶೀಲನೆ"
                      enClassName="text-sm font-bold text-[#1B3B24]"
                      knClassName="text-[11px]"
                    />
                  </div>
                </div>

                {visionBundle && visionBundle.images.length > 0 && (
                  <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {visionBundle.images.map((img) => (
                      <div key={img.id} className="overflow-hidden rounded-xl border border-[#D4CCB8] bg-[#FAF8F2]">
                        <img src={img.image_data_url} alt={img.angle_label} className="h-24 w-full object-cover" />
                        <div className="px-2 py-1 text-[10px] text-[#46634D]">
                          <strong className="text-[#1B3B24]">{img.image_role === 'farmer_upload' ? 'Farmer Upload' : 'Hub Inspection'}</strong>
                          <div>{img.angle_label}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <CropVisionCard
                  listingId={selectedListing.id}
                  imageRole="hub_inspection"
                  initialCropHint={selectedListing.crop_name}
                  onResultReady={(_res, firstImg) => {
                    if (firstImg) setQcPhoto(firstImg)
                    void api.getVisionResults(selectedListing.id).then(setVisionBundle).catch(() => {})
                  }}
                />
              </div>

              <FreshnessMonitorPanel
                listingId={selectedListing.id}
                role="hub_operator"
                actorName={inspectorName}
                onUpdated={() => void loadAll()}
              />
            </div>
          )}
          </div>
        )}

        {/* TAB 2: HUB CAPACITY, BOOKINGS & INVENTORY */}
        {tab === 'capacity' && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {hubs.map((hub) => (
                <div
                  key={hub.id}
                  className="rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] font-semibold text-[#6A7F6E]">
                        {hub.hub_code}
                      </p>
                      <h4 className="text-sm font-bold text-[#1B3B24]">{hub.name}</h4>
                      <p className="text-[11px] text-[#46634D]">{hub.district}</p>
                    </div>
                    <span className="rounded-full bg-[#FAF8F2] px-2 py-0.5 text-[10px] font-bold text-[#1B3B24]">
                      {hub.status}
                    </span>
                  </div>
                  <div className="mt-3 text-xs text-[#46634D]">
                    Open: <strong className="text-[#1B3B24]">{Math.round(hub.available_capacity_kg)} kg</strong> /{' '}
                    {Math.round(hub.daily_capacity_kg)} kg
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(['AVAILABLE', 'HIGH_CAPACITY', 'NEARLY_FULL', 'UNAVAILABLE'] as HubStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => void handleHubStatusChange(hub, st)}
                          className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                            hub.status === st
                              ? 'bg-[#2F6B3F] text-white'
                              : 'border border-[#D4CCB8] bg-white text-[#46634D] hover:border-[#2F6B3F]'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-5 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-[#2F6B3F]" />
                  <Bilingual
                    en="Scheduled Collection Bookings"
                    kn="ನಿಗದಿತ ಬೆಳೆ ಸಂಗ್ರಹಣೆ ಬುಕಿಂಗ್‌ಗಳು"
                    enClassName="text-sm font-bold text-[#1B3B24]"
                    knClassName="text-[11px]"
                  />
                </div>
                <div className="space-y-2.5">
                  {bookings.length === 0 ? (
                    <p className="text-xs text-[#6A7F6E]">No hub bookings scheduled yet.</p>
                  ) : (
                    bookings.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3DCC9] bg-[#FAF8F2] p-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#1B3B24]">
                            {b.booking_code} · {b.commodity} ({b.quantity_kg} kg)
                          </p>
                          <p className="text-[11px] text-[#46634D]">
                            {b.farmer_name} → {b.hub_name}
                          </p>
                        </div>
                        <span className="rounded-full bg-[#E8F4EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F6E43]">
                          {b.scheduled_slot}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-5 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                  <Boxes className="h-4 w-4 text-[#2F6B3F]" />
                  <Bilingual
                    en="Current Hub Graded Inventory"
                    kn="ಕೇಂದ್ರದಲ್ಲಿರುವ ಶ್ರೇಣೀಕೃತ ಬೆಳೆ ದಾಸ್ತಾನು"
                    enClassName="text-sm font-bold text-[#1B3B24]"
                    knClassName="text-[11px]"
                  />
                </div>
                <div className="space-y-2.5">
                  {inventory.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3DCC9] bg-[#FAF8F2] p-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#1B3B24]">
                          {inv.commodity} · {inv.quantity_kg} kg (Grade {inv.assigned_grade})
                        </p>
                        <p className="text-[11px] text-[#46634D]">
                          {inv.hub_name} · {inv.storage_zone}
                        </p>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#2F6B3F]">
                        {inv.stock_status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: DISPATCH, SHIPMENT GPS/MILESTONE & TIMELINE */}
        {tab === 'dispatch' && (
          <div className="space-y-6">
            <form
              onSubmit={handleUpdateShipmentLocation}
              className="rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-5 shadow-sm"
            >
              <div className="mb-3 flex items-center gap-2">
                <Radio className="h-4 w-4 text-[#2F6B3F]" />
                <Bilingual
                  en="Update Shipment Transit Coordinates / Milestone"
                  kn="ಸಾಗಣೆ ಸ್ಥಳ ಮತ್ತು ಮೈಲಿಗಲ್ಲು ನವೀಕರಿಸಿ"
                  enClassName="text-base font-bold text-[#1B3B24]"
                  knClassName="text-xs font-medium text-[#2F6B3F]"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Consignment</label>
                  <select
                    value={shipListingId}
                    onChange={(e) => setShipListingId(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-2.5 py-2 text-xs"
                  >
                    {listings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.tracking_id || `#${l.id}`} · {l.crop_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Tracking Mode</label>
                  <select
                    value={shipMode}
                    onChange={(e) => setShipMode(e.target.value as 'MANUAL_MILESTONE' | 'GPS_LIVE')}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="MANUAL_MILESTONE">Manual Milestone</option>
                    <option value="GPS_LIVE">GPS Live Ping</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Corridor Checkpoint</label>
                  <select
                    value={shipPoint}
                    onChange={(e) => setShipPoint(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-2.5 py-2 text-xs"
                  >
                    {Object.keys(HUB_LOCATIONS).map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">Driver / Vehicle</label>
                  <input
                    type="text"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#46634D]">ETA (min)</label>
                  <input
                    type="number"
                    min={0}
                    value={etaMinutes}
                    onChange={(e) => setEtaMinutes(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2F6B3F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#235230]"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Update Pin
                  </button>
                </div>
              </div>
            </form>

            <HubsAndMap
              role="hub_operator"
              listings={listings}
              activeListingId={shipListingId}
              onBookingCreated={() => void loadAll()}
            />

            <TrackProduceTimeline
              listings={listings}
              initialIdentifier={shipListingId}
              role="hub_operator"
              actorName={inspectorName}
              onOpenQualityReport={(id) => setInspectModalListingId(id)}
            />
          </div>
        )}
      </div>

      <QualityReportModal
        listingId={inspectModalListingId}
        role="hub_operator"
        onClose={() => setInspectModalListingId(null)}
        onDecisionSaved={() => void loadAll()}
      />
    </div>
  )
}
