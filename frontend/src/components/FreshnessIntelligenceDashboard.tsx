import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Filter,
  Leaf,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  ThermometerSnowflake,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  api,
  type CollectionHub,
  type CropMetadataRecord,
  type FreshnessDashboardResponse,
  type PortalRole,
} from '../api/client'
import { Bilingual, CountUpNumber } from './Bilingual'
import { FRESHNESS_BADGE, FreshnessMonitorPanel } from './FreshnessMonitorPanel'

interface FreshnessIntelligenceDashboardProps {
  role: PortalRole
}

export function FreshnessIntelligenceDashboard({
  role,
}: FreshnessIntelligenceDashboardProps) {
  const [data, setData] = useState<FreshnessDashboardResponse | null>(null)
  const [hubs, setHubs] = useState<CollectionHub[]>([])
  const [metadata, setMetadata] = useState<CropMetadataRecord[]>([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [commodity, setCommodity] = useState('')
  const [hubId, setHubId] = useState<string>('')
  const [district, setDistrict] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [days, setDays] = useState(30)

  const [selectedListingId, setSelectedListingId] = useState<number | null>(null)
  const [showMetadataRef, setShowMetadataRef] = useState(false)

  const loadDashboard = async () => {
    setLoading(true)
    try {
      const [dash, hubList, metaList] = await Promise.all([
        api.getFreshnessDashboard({
          commodity: commodity || undefined,
          hubId: hubId ? Number(hubId) : null,
          district: district || undefined,
          status: statusFilter || undefined,
          days,
        }),
        api.getHubs(),
        api.getCropMetadata(),
      ])
      setData(dash)
      setHubs(hubList)
      setMetadata(metaList)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadDashboard()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commodity, hubId, district, statusFilter, days])

  const handleMarkAlertRead = async (id: number) => {
    await api.markFreshnessAlertRead(id)
    await loadDashboard()
  }

  const kpis = data?.kpis

  return (
    <div className="bg-agri-freshness min-h-[calc(100vh-58px)] w-full overflow-x-hidden pb-12">
      <div className="mx-auto w-full max-w-7xl min-w-0 space-y-5 px-3 pt-4 sm:px-6 sm:pt-6">
        {/* Top Hero */}
        <section className="rounded-3xl border border-[#DCE5D5] bg-[#FFFEFA]/92 p-4 shadow-sm backdrop-blur-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F4EC] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#1F6E43]">
                <Leaf className="h-3.5 w-3.5" />
                BeleSiri Freshness Intelligence · ತಾಜಾತನ ವಿಶ್ಲೇಷಣೆ
              </span>
              <Bilingual
                en="Post-Harvest Freshness Monitor & Spoilage Risk Control"
                kn="ಬೆಳೆ-ಆಧಾರಿತ ತಾಜಾತನ ಅಂದಾಜು, ಶೇಖರಣಾ ಸ್ಥಿತಿ ಮತ್ತು ಹಾಳಾಗುವ ಎಚ್ಚರಿಕೆ"
                enClassName="mt-1 text-2xl font-bold text-[#1B3B24] sm:text-3xl"
                knClassName="text-sm font-medium text-[#2F6B3F]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMetadataRef((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4CCB8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1B3B24] hover:border-[#2F6B3F]"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#2F6B3F]" />
                <Bilingual
                  en="Crop Storage Metadata"
                  kn="ಬೆಳೆ ಶೇಖರಣಾ ಮಾನದಂಡ"
                  inline
                />
              </button>
              <button
                type="button"
                onClick={() => void loadDashboard()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F6B3F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#235230]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          {kpis && (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { en: 'Active Lots', kn: 'ಸಕ್ರಿಯ ಸರಕು', val: kpis.total_active_consignments, cls: 'text-[#1B3B24]' },
                { en: 'Fresh / Good', kn: 'ತಾಜಾ / ಉತ್ತಮ', val: kpis.fresh_consignments, cls: 'text-[#1F6E43]' },
                { en: 'Urgent Dispatch', kn: 'ತುರ್ತು ರವಾನೆ', val: kpis.urgent_dispatch_consignments, cls: 'text-[#B76A08]' },
                { en: 'High Spoilage Risk', kn: 'ಹೆಚ್ಚು ಅಪಾಯ', val: kpis.high_spoilage_risk_consignments, cls: 'text-red-700' },
                { en: 'Human Inspected', kn: 'ಪರಿಶೀಲಿತ', val: kpis.recently_inspected_count, cls: 'text-[#2F6B3F]' },
                { en: 'Missing Temp/Storage', kn: 'ಮಾಹಿತಿ ಕೊರತೆ', val: kpis.missing_storage_info_count, cls: 'text-[#6A7F6E]' },
              ].map((card) => (
                <div
                  key={card.en}
                  className="rounded-2xl border border-[#E3DCC9] bg-[#FAF8F2] p-3.5"
                >
                  <Bilingual
                    en={card.en}
                    kn={card.kn}
                    enClassName="text-[11px] font-semibold text-[#46634D]"
                    knClassName="text-[10px]"
                  />
                  <div className={`mt-1 text-2xl font-bold ${card.cls}`}>
                    <CountUpNumber value={card.val} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {kpis?.avg_listing_to_collection_hours !== null && kpis?.avg_listing_to_collection_hours !== undefined && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-[#46634D]">
              <Clock className="h-3.5 w-3.5 text-[#2F6B3F]" />
              Average recorded Listing → Hub Collection lead time:{' '}
              <strong className="text-[#1B3B24]">{kpis.avg_listing_to_collection_hours} hours</strong>
            </p>
          )}
        </section>

        {/* Optional Crop Storage Reference Drawer */}
        {showMetadataRef && (
          <section className="rounded-2xl border border-[#D4CCB8] bg-white p-5 shadow-sm">
            <Bilingual
              en="Configured Agricultural Post-Harvest Reference Database (ICAR-IIHR / TNAU / UC Davis)"
              kn="ಬೆಳೆ-ನಿರ್ದಿಷ್ಟ ಕೊಯ್ಲು ನಂತರದ ಶೇಖರಣಾ ಅವಧಿ ಮತ್ತು ತಾಪಮಾನ ಮಾನದಂಡ"
              enClassName="text-sm font-bold text-[#1B3B24]"
              knClassName="text-xs font-medium text-[#2F6B3F]"
            />
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F2] text-[10px] uppercase text-[#5A6D5E]">
                  <tr>
                    <th className="px-3 py-2">Commodity</th>
                    <th className="px-3 py-2">Ambient Window</th>
                    <th className="px-3 py-2">Cold Storage Window</th>
                    <th className="px-3 py-2">Temp &amp; RH</th>
                    <th className="px-3 py-2">Source &amp; Limitations</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {metadata.map((m) => (
                    <tr key={m.id}>
                      <td className="px-3 py-2 font-semibold text-[#1B3B24]">
                        {m.commodity}
                        <div className="text-[10px] font-normal text-[#46634D]">{m.variety}</div>
                      </td>
                      <td className="px-3 py-2">
                        {m.ambient_min_hours}–{m.ambient_max_hours}h
                      </td>
                      <td className="px-3 py-2 text-[#1F6E43] font-medium">
                        {m.cold_min_hours}–{m.cold_max_hours}h
                      </td>
                      <td className="px-3 py-2">
                        {m.recommended_temp_min_c}–{m.recommended_temp_max_c}°C ·{' '}
                        {m.recommended_humidity_min_pct}–{m.recommended_humidity_max_pct}%
                      </td>
                      <td className="px-3 py-2 text-[11px] text-[#46634D]">
                        <strong>{m.source_reference}:</strong> {m.conditions_and_limitations}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Filters + Distribution Chart + Live Freshness Alerts */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="space-y-4 rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-5 shadow-sm lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-[#2F6B3F]" />
                <Bilingual
                  en="Freshness Distribution by Crop"
                  kn="ಬೆಳೆಗಳ ಪ್ರಕಾರ ತಾಜಾತನ ಸ್ಥಿತಿ"
                  enClassName="text-sm font-bold text-[#1B3B24]"
                  knClassName="text-[11px]"
                />
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <input
                  type="text"
                  placeholder="Crop filter..."
                  value={commodity}
                  onChange={(e) => setCommodity(e.target.value)}
                  className="w-28 rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1 text-xs"
                />
                <select
                  value={hubId}
                  onChange={(e) => setHubId(e.target.value)}
                  className="rounded-lg border border-[#D4CCB8] bg-white px-2 py-1 text-xs"
                >
                  <option value="">All Hubs</option>
                  {hubs.map((h) => (
                    <option key={h.id} value={String(h.id)}>
                      {h.name}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-[#D4CCB8] bg-white px-2 py-1 text-xs"
                >
                  <option value="">All Statuses</option>
                  {Object.keys(FRESHNESS_BADGE).map((st) => (
                    <option key={st} value={st}>
                      {st.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
                <select
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="rounded-lg border border-[#D4CCB8] bg-white px-2 py-1 text-xs"
                >
                  <option value={7}>Last 7d</option>
                  <option value={30}>Last 30d</option>
                  <option value={90}>Last 90d</option>
                </select>
              </div>
            </div>

            <div className="h-64 w-full min-w-0">
              {data && data.freshness_by_crop.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={data.freshness_by_crop}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D4" />
                    <XAxis dataKey="commodity" tick={{ fontSize: 11, fill: '#35533C' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#35533C' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="fresh_or_good" name="Fresh / Good" fill="#2F6B3F" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="urgent_or_risk" name="Urgent / Spoilage Risk" fill="#C2410C" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-[#6A7F6E]">
                  No consignments match current filters.
                </div>
              )}
            </div>
          </section>

          {/* Spoilage Risk Alerts Feed */}
          <section className="space-y-3 rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-5 shadow-sm lg:col-span-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#B54708]" />
                <Bilingual
                  en={`Freshness & Spoilage Alerts (${data?.alerts.length ?? 0})`}
                  kn="ತಾಜಾತನ ಮತ್ತು ಹಾಳಾಗುವ ಎಚ್ಚರಿಕೆಗಳು"
                  enClassName="text-sm font-bold text-[#1B3B24]"
                  knClassName="text-[11px]"
                />
              </div>
            </div>

            <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
              {!data || data.alerts.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6A7F6E]">
                  No active spoilage risk alerts. All monitored lots within safe window.
                </p>
              ) : (
                data.alerts.map((al) => (
                  <div
                    key={al.id}
                    className={`rounded-xl border p-3 text-xs ${
                      al.severity === 'CRITICAL'
                        ? 'border-red-200 bg-red-50'
                        : 'border-amber-200 bg-amber-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-[#1B3B24]">
                        Freshness Alert – {al.commodity} ({al.tracking_id})
                      </span>
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold">
                        {al.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#35533C]">
                      <strong>Reason:</strong> {al.reason}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#2F6B3F]">
                      Action: {al.recommended_action}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-[#6A7F6E]">
                      <span>{new Date(al.created_at).toLocaleString()}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedListingId(al.listing_id)}
                          className="font-semibold text-[#1B3B24] underline"
                        >
                          Inspect
                        </button>
                        {!al.is_read && (
                          <button
                            type="button"
                            onClick={() => void handleMarkAlertRead(al.id)}
                            className="font-semibold text-[#2F6B3F] underline"
                          >
                            Acknowledge
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Selected Consignment Freshness Monitor Drawer */}
        {selectedListingId && (
          <FreshnessMonitorPanel
            listingId={selectedListingId}
            role={role}
            onClose={() => setSelectedListingId(null)}
            onUpdated={() => void loadDashboard()}
          />
        )}

        {/* Consignment Freshness Ledger Table */}
        <section className="overflow-hidden rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE0] px-5 py-4">
            <Bilingual
              en="Active Consignment Freshness & Storage Monitor"
              kn="ಪ್ರತಿ ಸರಕಿನ ತಾಜಾತನ ಮತ್ತು ಶೇಖರಣಾ ವರದಿ"
              enClassName="text-sm font-bold text-[#1B3B24]"
              knClassName="text-[11px]"
            />
            <input
              type="text"
              placeholder="Filter district..."
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1 text-xs"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F2] text-[10px] uppercase tracking-wide text-[#5A6D5E]">
                <tr>
                  <th className="px-4 py-3">Tracking &amp; Crop</th>
                  <th className="px-4 py-3">Farmer / District</th>
                  <th className="px-4 py-3">Hub &amp; Grade</th>
                  <th className="px-4 py-3">Freshness Status</th>
                  <th className="px-4 py-3">Est. Remaining Window</th>
                  <th className="px-4 py-3">Storage / Temp</th>
                  <th className="px-4 py-3 text-right">Monitor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {(data?.consignments ?? []).map((item) => {
                  const badge =
                    FRESHNESS_BADGE[item.freshness_status] ?? FRESHNESS_BADGE.GOOD
                  return (
                    <tr key={item.listing_id} className="hover:bg-[#FAF8F2]/60">
                      <td className="px-4 py-3">
                        <span className="font-mono text-[11px] font-bold text-[#2F6B3F]">
                          {item.tracking_id}
                        </span>
                        <div className="font-semibold text-[#1B3B24]">
                          {item.commodity} ({item.quantity_kg} kg)
                          {item.is_demo && (
                            <span className="ml-1.5 rounded bg-[#F5EFE0] px-1.5 py-0.5 text-[9px] text-[#785E29]">
                              Sample
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#46634D]">
                        <div className="font-medium text-[#1B3B24]">{item.farmer_name}</div>
                        <div>{item.district}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[#1B3B24]">{item.hub_name}</div>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#46634D]">
                          {item.human_inspected ? (
                            <PackageCheck className="h-3 w-3 text-[#1F6E43]" />
                          ) : (
                            <AlertTriangle className="h-3 w-3 text-[#B76A08]" />
                          )}
                          Grade {item.grade} ({item.human_inspected ? 'Verified' : 'Farmer/AI'})
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded-lg border px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                          {badge.en}
                        </span>
                        {item.deteriorating_faster && (
                          <p className="mt-0.5 text-[10px] font-semibold text-red-700">
                            Faster deterioration flagged
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#1B3B24]">
                          {item.estimated_usable_window_text}
                        </div>
                        <div className="text-[10px] text-[#6A7F6E]">
                          Confidence: {item.confidence_level}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[11px]">
                        {item.missing_storage_info ? (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                            <ThermometerSnowflake className="h-3 w-3" />
                            Temp unrecorded
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#1F6E43]">
                            <CheckCircle2 className="h-3 w-3" />
                            {item.temperature_c}°C / {item.humidity_pct ?? '--'}% RH
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedListingId(item.listing_id)}
                          className="rounded-xl border border-[#2F6B3F] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#2F6B3F] hover:bg-[#EDF5EE]"
                        >
                          Freshness Report
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}
