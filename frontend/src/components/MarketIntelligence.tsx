import { useEffect, useState } from 'react'
import {
  AlertCircle,
  BarChart3,
  Calendar,
  Clock,
  Database,
  Layers,
  Plus,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  api,
  type CommodityItem,
  type DiscoveryResponse,
  type MarketCompareResponse,
  type MarketTrendResponse,
} from '../api/client'
import { Bilingual, CountUpNumber } from './Bilingual'

const CATEGORIES = [
  'All',
  'Vegetables',
  'Fruits',
  'Flowers',
  'Grains & Cereals',
  'Pulses & Spices',
]

const COMPARE_COLORS = ['#2F6B3F', '#C4862B', '#9A3F32', '#3B6E8C']

interface MarketIntelligenceProps {
  initialCommodity?: string
  onFindBuyersForCrop?: (commodity: string) => void
}

export function MarketIntelligence({
  initialCommodity = 'Tomato',
  onFindBuyersForCrop,
}: MarketIntelligenceProps) {
  const [commodities, setCommodities] = useState<CommodityItem[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')

  const [selectedCommodity, setSelectedCommodity] = useState(initialCommodity)
  const [selectedMarket, setSelectedMarket] = useState('All Markets')
  const [daysRange, setDaysRange] = useState<number>(30)
  const [showArrivals, setShowArrivals] = useState(true)

  const [compareCommodities, setCompareCommodities] = useState<string[]>([
    'Tomato',
    'Spinach',
    'Onion',
  ])

  const [trendData, setTrendData] = useState<MarketTrendResponse | null>(null)
  const [compareData, setCompareData] = useState<MarketCompareResponse | null>(null)
  const [discovery, setDiscovery] = useState<DiscoveryResponse | null>(null)
  const [loadingTrend, setLoadingTrend] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Admin add commodity state
  const [showAddForm, setShowAddForm] = useState(false)
  const [newCropName, setNewCropName] = useState('')
  const [newCropKannada, setNewCropKannada] = useState('')
  const [newCropCategory, setNewCropCategory] = useState('Vegetables')

  const loadCatalogueAndDiscovery = async () => {
    try {
      const [cats, disc] = await Promise.all([
        api.getCommodities(searchTerm, selectedCategory),
        api.getDiscovery(),
      ])
      setCommodities(cats)
      setDiscovery(disc)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load commodity catalogue')
    }
  }

  useEffect(() => {
    void loadCatalogueAndDiscovery()
  }, [searchTerm, selectedCategory])

  useEffect(() => {
    let active = true
    setLoadingTrend(true)
    setError(null)
    api
      .getMarketTrends(selectedCommodity, selectedMarket, daysRange)
      .then((res) => {
        if (!active) return
        setTrendData(res)
        if (
          selectedMarket !== 'All Markets' &&
          !res.available_markets.includes(selectedMarket)
        ) {
          setSelectedMarket('All Markets')
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load price trends')
      })
      .finally(() => {
        if (active) setLoadingTrend(false)
      })
    return () => {
      active = false
    }
  }, [selectedCommodity, selectedMarket, daysRange])

  useEffect(() => {
    if (compareCommodities.length === 0) return
    api
      .compareMarketPrices(compareCommodities, daysRange)
      .then(setCompareData)
      .catch(() => {})
  }, [compareCommodities, daysRange])

  const handleAddCommodity = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCropName.trim()) return
    try {
      const added = await api.addCommodity({
        name: newCropName.trim(),
        kannada_name: newCropKannada.trim(),
        category: newCropCategory,
      })
      setCommodities((prev) => [added, ...prev])
      setSelectedCommodity(added.name)
      setNewCropName('')
      setNewCropKannada('')
      setShowAddForm(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add commodity')
    }
  }

  const toggleCompare = (name: string) => {
    setCompareCommodities((prev) => {
      if (prev.includes(name)) {
        return prev.length > 1 ? prev.filter((c) => c !== name) : prev
      }
      return [...prev.slice(-2), name]
    })
  }

  return (
    <section className="bg-agri-botanical min-h-[calc(100vh-58px)] w-full overflow-x-hidden px-3 py-4 sm:px-6 sm:py-6">
      <div className="animate-page-reveal mx-auto w-full max-w-7xl min-w-0 space-y-5">
        {/* Header Card */}
        <div className="rounded-2xl border border-[#DCE2D6] bg-[#FFFEFA]/92 p-4 shadow-xs backdrop-blur-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#2F6B3F]">
                <BarChart3 className="h-4 w-4" />
                <Bilingual
                  en="Agricultural Market Intelligence"
                  kn="ಕೃಷಿ ಮಾರುಕಟ್ಟೆ ಬುದ್ಧಿಮತ್ತೆ ಮತ್ತು ಬೆಲೆ ವಿಶ್ಲೇಷಣೆ"
                  inline
                />
              </div>
              <Bilingual
                en="Multi-Crop Price Movements, Arrivals & Market Spreads"
                kn="ವಿವಿಧ ಬೆಳೆಗಳ ದೈನಂದಿನ ಬೆಲೆ ಚಲನೆ, ಆವಕ ಮತ್ತು ಮಾರುಕಟ್ಟೆ ಹೋಲಿಕೆ"
                enClassName="fluid-h1 mt-1 font-semibold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#4A6852]"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2F6B3F] bg-[#F4F8F4] px-3.5 py-2 text-xs font-semibold text-[#2F6B3F] transition hover:bg-[#2F6B3F] hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <Bilingual en="Add Commodity" kn="ಹೊಸ ಬೆಳೆ ಸೇರಿಸಿ" inline />
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddCommodity}
              className="animate-modal-pop mt-4 grid gap-3 rounded-xl border border-[#D4E2D4] bg-[#F6FAF6] p-4 sm:grid-cols-4"
            >
              <input
                type="text"
                required
                value={newCropName}
                onChange={(e) => setNewCropName(e.target.value)}
                placeholder="Commodity name (e.g. Ginger)"
                className="rounded-lg border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newCropKannada}
                onChange={(e) => setNewCropKannada(e.target.value)}
                placeholder="Kannada name (e.g. ಶುಂಠಿ)"
                className="rounded-lg border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
              />
              <select
                value={newCropCategory}
                onChange={(e) => setNewCropCategory(e.target.value)}
                className="rounded-lg border border-[#D4CCB8] bg-white px-3 py-2 text-xs"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-lg bg-[#2F6B3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#235230]"
              >
                Save Commodity · ಉಳಿಸಿ
              </button>
            </form>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-[#E6C5C0] bg-[#FDF3F1] px-4 py-3 text-xs text-[#8B382E]">
            {error}
          </div>
        )}

        {/* Commodity Search & Broad Dynamic Catalogue */}
        <div className="rounded-2xl border border-[#DCE2D6] bg-white/92 p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A6D5E]" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search 40+ crops · ಬೆಳೆ ಹುಡುಕಿ..."
                className="w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] py-2 pl-9 pr-3 text-xs text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    selectedCategory === cat
                      ? 'bg-[#2F6B3F] text-white'
                      : 'border border-[#D8D0BE] bg-[#FAF8F2] text-[#1B3B24] hover:border-[#2F6B3F]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-5">
            {commodities.map((c) => {
              const active = selectedCommodity.toLowerCase() === c.name.toLowerCase()
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCommodity(c.name)
                    setSelectedMarket('All Markets')
                  }}
                  className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition-all hover:-translate-y-0.5 ${
                    active
                      ? 'border-[#2F6B3F] bg-[#EEF6EE] shadow-xs'
                      : 'border-[#E2DAC8] bg-[#FAF8F2] hover:border-[#2F6B3F]/60'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-[#1B3B24]">{c.name}</div>
                    {c.kannada_name && (
                      <div className="font-kannada text-[10px] text-[#4A6852]">
                        {c.kannada_name}
                      </div>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px]">
                    {c.has_market_data ? (
                      <>
                        <span className="font-bold text-[#2F6B3F]">
                          ₹{c.latest_modal_price_per_kg}/kg
                        </span>
                        <span
                          className={
                            (c.latest_change_pct ?? 0) < 0
                              ? 'font-semibold text-[#9C453B]'
                              : (c.latest_change_pct ?? 0) > 0
                                ? 'font-semibold text-[#2F6B3F]'
                                : 'text-[#5A6D5E]'
                          }
                        >
                          {(c.latest_change_pct ?? 0) > 0 ? '+' : ''}
                          {c.latest_change_pct}%
                        </span>
                      </>
                    ) : (
                      <span className="text-[#7A857C]">No price records</span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Main Interactive Price Trend Graph */}
        <div className="rounded-2xl border border-[#DCE2D6] bg-white/95 p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEAE0] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="fluid-h1 font-semibold text-[#1B3B24]">
                  {selectedCommodity} · Price Trend
                </h2>
                {trendData && (
                  <span
                    className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${
                      trendData.data_status === 'live'
                        ? 'bg-[#E3F0E5] text-[#1B3B24]'
                        : trendData.data_status === 'unavailable'
                          ? 'bg-[#F2EDE3] text-[#5A6D5E]'
                          : 'bg-[#FBF3E2] text-[#7D5B1C]'
                    }`}
                  >
                    {trendData.data_status.toUpperCase()} DATA
                  </span>
                )}
              </div>
              {trendData && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#5A6D5E]">
                  <span className="inline-flex items-center gap-1">
                    <Database className="h-3.5 w-3.5 text-[#2F6B3F]" />
                    Source: {trendData.source}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Layers className="h-3.5 w-3.5 text-[#2F6B3F]" />
                    Market: {trendData.market_name} · Unit: {trendData.unit}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#2F6B3F]" />
                    Updated: {trendData.last_updated.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              )}
            </div>

            {/* Graph Controls: Market Selector, Date Range, Arrivals Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedMarket}
                onChange={(e) => setSelectedMarket(e.target.value)}
                className="rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs font-medium text-[#1B3B24]"
              >
                <option value="All Markets">Primary / All Markets</option>
                {trendData?.available_markets.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] p-0.5 text-xs">
                {[1, 7, 30, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDaysRange(d)}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                      daysRange === d ? 'bg-[#2F6B3F] text-white' : 'text-[#4A5E4F]'
                    }`}
                  >
                    {d === 1 ? 'Daily' : `${d}D`}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowArrivals((v) => !v)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  showArrivals
                    ? 'border-[#2F6B3F] bg-[#EEF6EE] text-[#2F6B3F]'
                    : 'border-[#D4CCB8] bg-[#FAF8F2] text-[#5A6D5E]'
                }`}
              >
                Arrivals · ಆವಕ
              </button>
            </div>
          </div>

          {loadingTrend ? (
            <div className="mt-5 h-72 animate-pulse rounded-2xl bg-[#F2EDE3]" />
          ) : !trendData || !trendData.data_available ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4CCB8] bg-[#FAF8F2] p-10 text-center">
              <AlertCircle className="h-8 w-8 text-[#8A7346]" />
              <Bilingual
                en={`Market price records are currently unavailable for ${selectedCommodity}.`}
                kn={`${selectedCommodity} ಬೆಳೆಗೆ ಪ್ರಸ್ತುತ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ದಾಖಲೆಗಳು ಲಭ್ಯವಿಲ್ಲ.`}
                enClassName="mt-3 text-sm font-semibold text-[#1B3B24]"
                knClassName="text-xs text-[#5A6D5E]"
              />
              <p className="mt-2 max-w-md text-xs text-[#5A6D5E]">
                BeleSiri never invents prices or synthetic trends. Import official CSV rows or
                configure AGMARKNET sync to populate historical records for this commodity.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {/* Summary Metric Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#DCE5DA] bg-[#F5F9F5] p-3.5">
                  <Bilingual
                    en="Latest Modal"
                    kn="ಇತ್ತೀಚಿನ ಮಾದರಿ ದರ"
                    enClassName="text-[11px] font-semibold text-[#4A5E4F]"
                    knClassName="text-[10px]"
                  />
                  <div className="mt-1 text-xl font-bold text-[#2F6B3F]">
                    <CountUpNumber
                      value={trendData.latest_modal ?? 0}
                      prefix="₹"
                      suffix="/kg"
                      decimals={1}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] p-3.5">
                  <Bilingual
                    en="Previous Record"
                    kn="ಹಿಂದಿನ ದಾಖಲೆ"
                    enClassName="text-[11px] font-semibold text-[#4A5E4F]"
                    knClassName="text-[10px]"
                  />
                  <div className="mt-1 text-xl font-bold text-[#1B3B24]">
                    ₹{trendData.previous_modal?.toFixed(1)}/kg
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] p-3.5">
                  <Bilingual
                    en="Period Average"
                    kn="ಅವಧಿ ಸರಾಸರಿ"
                    enClassName="text-[11px] font-semibold text-[#4A5E4F]"
                    knClassName="text-[10px]"
                  />
                  <div className="mt-1 text-xl font-bold text-[#1B3B24]">
                    ₹{trendData.avg_period?.toFixed(1)}/kg
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] p-3.5">
                  <Bilingual
                    en="Period Movement"
                    kn="ಬೆಲೆ ಬದಲಾವಣೆ"
                    enClassName="text-[11px] font-semibold text-[#4A5E4F]"
                    knClassName="text-[10px]"
                  />
                  <div
                    className={`mt-1 inline-flex items-center gap-1 text-xl font-bold ${
                      (trendData.change_pct ?? 0) < 0
                        ? 'text-[#9C453B]'
                        : (trendData.change_pct ?? 0) > 0
                          ? 'text-[#2F6B3F]'
                          : 'text-[#1B3B24]'
                    }`}
                  >
                    {(trendData.change_pct ?? 0) < 0 ? (
                      <TrendingDown className="h-5 w-5" />
                    ) : (
                      <TrendingUp className="h-5 w-5" />
                    )}
                    {(trendData.change_pct ?? 0) > 0 ? '+' : ''}
                    {trendData.change_pct}%
                  </div>
                </div>
              </div>

              {/* Smooth Min/Modal/Max Price Line/Area Chart */}
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData.series} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="modalFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2F6B3F" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#2F6B3F" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D4" />
                    <XAxis dataKey="price_date" tick={{ fontSize: 11, fill: '#5A6D5E' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#5A6D5E' }}
                      tickFormatter={(v) => `₹${v}`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#D4CCB8',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                      formatter={(val, name) => [`₹${val}/kg`, String(name)]}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Area
                      type="monotone"
                      dataKey="max_price_per_kg"
                      name="Max Price (₹/kg)"
                      stroke="#B89446"
                      strokeWidth={1.6}
                      strokeDasharray="4 4"
                      fill="none"
                      animationDuration={600}
                    />
                    <Area
                      type="monotone"
                      dataKey="modal_price_per_kg"
                      name="Modal Price (₹/kg)"
                      stroke="#2F6B3F"
                      strokeWidth={2.6}
                      fill="url(#modalFill)"
                      animationDuration={700}
                    />
                    <Area
                      type="monotone"
                      dataKey="min_price_per_kg"
                      name="Min Price (₹/kg)"
                      stroke="#9A3F32"
                      strokeWidth={1.6}
                      strokeDasharray="3 3"
                      fill="none"
                      animationDuration={600}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Optional Arrival Quantities Chart */}
              {showArrivals && (
                <div>
                  <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#4A5E4F]">
                    <Calendar className="h-3.5 w-3.5 text-[#2F6B3F]" />
                    <span>Daily Market Arrivals (Tons) · ದೈನಂದಿನ ಆವಕ (ಟನ್)</span>
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={trendData.series}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D4" />
                        <XAxis dataKey="price_date" tick={{ fontSize: 10, fill: '#5A6D5E' }} />
                        <YAxis tick={{ fontSize: 10, fill: '#5A6D5E' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#FFFFFF',
                            borderColor: '#D4CCB8',
                            borderRadius: '10px',
                            fontSize: '12px',
                          }}
                        />
                        <Bar
                          dataKey="arrivals_tons"
                          name="Arrivals (tons)"
                          fill="#6E9476"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Multi-Commodity & Market-Wise Comparison */}
        {compareData && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#DCE2D6] bg-white/95 p-5 shadow-xs">
              <Bilingual
                en="Compare Multiple Commodities (₹/kg)"
                kn="ಬಹು ಬೆಳೆಗಳ ದರ ಹೋಲಿಕೆ (₹/ಕೆಜಿ)"
                enClassName="text-sm font-semibold text-[#1B3B24]"
                knClassName="text-[11px]"
              />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {['Tomato', 'Spinach', 'Chrysanthemum', 'Onion', 'Potato', 'Mango', 'Ragi'].map(
                  (name) => {
                    const active = compareCommodities.includes(name)
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => toggleCompare(name)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          active
                            ? 'border-[#2F6B3F] bg-[#2F6B3F] text-white'
                            : 'border-[#D4CCB8] bg-[#FAF8F2] text-[#1B3B24]'
                        }`}
                      >
                        {name}
                      </button>
                    )
                  }
                )}
              </div>

              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={compareData.series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D4" />
                    <XAxis dataKey="price_date" tick={{ fontSize: 10, fill: '#5A6D5E' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#5A6D5E' }} tickFormatter={(v) => `₹${v}`} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {compareData.commodities.map((comm, idx) => (
                      <Line
                        key={comm}
                        type="monotone"
                        dataKey={comm}
                        stroke={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                        strokeWidth={2.2}
                        dot={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Market-wise spread comparison */}
            <div className="rounded-2xl border border-[#DCE2D6] bg-white/95 p-5 shadow-xs">
              <Bilingual
                en="Market-Wise Latest Modal Prices (₹/kg)"
                kn="ಮಾರುಕಟ್ಟೆವಾರು ಇತ್ತೀಚಿನ ದರ ಹೋಲಿಕೆ"
                enClassName="text-sm font-semibold text-[#1B3B24]"
                knClassName="text-[11px]"
              />
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={compareData.market_comparison.slice(0, 8)}
                    layout="vertical"
                    margin={{ left: 20, right: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D4" />
                    <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => `₹${v}`} />
                    <YAxis
                      type="category"
                      dataKey="market_name"
                      width={130}
                      tick={{ fontSize: 10, fill: '#1B3B24' }}
                    />
                    <Tooltip formatter={(val) => [`₹${val}/kg`, 'Modal Price']} />
                    <Bar dataKey="modal_price_per_kg" fill="#2F6B3F" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Agricultural Discovery Section */}
        {discovery && (
          <div className="rounded-2xl border border-[#DCE2D6] bg-white/95 p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Bilingual
                en="Agricultural Market Discovery"
                kn="ಕೃಷಿ ಮಾರುಕಟ್ಟೆ ಅನ್ವೇಷಣೆ (ಇಳಿಕೆ, ಏರಿಕೆ ಮತ್ತು ಉತ್ತಮ ಮಾರುಕಟ್ಟೆಗಳು)"
                enClassName="text-base font-semibold text-[#1B3B24]"
                knClassName="text-xs"
              />
              <span className="text-[11px] text-[#5A6D5E]">{discovery.data_label}</span>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {/* Declining Prices */}
              <div className="rounded-xl border border-[#E6C5C0] bg-[#FDF6F4] p-4">
                <Bilingual
                  en="Declining Prices (Risk Watch)"
                  kn="ಬೆಲೆ ಇಳಿಕೆಯಾದ ಬೆಳೆಗಳು"
                  enClassName="text-xs font-semibold text-[#8B382E]"
                  knClassName="text-[10px] text-[#8B382E]"
                />
                <div className="mt-3 space-y-2">
                  {discovery.declining_prices.slice(0, 4).map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedCommodity(item.commodity)}
                      className="flex w-full items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-xs transition hover:border hover:border-[#9A3F32]"
                    >
                      <div>
                        <div className="font-semibold text-[#1B3B24]">{item.commodity}</div>
                        <div className="text-[10px] text-[#5A6D5E]">{item.market_name}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#9A3F32]">{item.change_pct}%</div>
                        <div className="text-[10px] text-[#5A6D5E]">₹{item.modal_price_per_kg}/kg</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Rising Prices */}
              <div className="rounded-xl border border-[#CFE0D1] bg-[#F3F8F3] p-4">
                <Bilingual
                  en="Rising Prices"
                  kn="ಬೆಲೆ ಏರಿಕೆಯಾದ ಬೆಳೆಗಳು"
                  enClassName="text-xs font-semibold text-[#2F6B3F]"
                  knClassName="text-[10px]"
                />
                <div className="mt-3 space-y-2">
                  {discovery.rising_prices.slice(0, 4).map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedCommodity(item.commodity)}
                      className="flex w-full items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-xs transition hover:border hover:border-[#2F6B3F]"
                    >
                      <div>
                        <div className="font-semibold text-[#1B3B24]">{item.commodity}</div>
                        <div className="text-[10px] text-[#5A6D5E]">{item.market_name}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#2F6B3F]">+{item.change_pct}%</div>
                        <div className="text-[10px] text-[#5A6D5E]">₹{item.modal_price_per_kg}/kg</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Better Nearby Markets */}
              <div className="rounded-xl border border-[#E2D8C0] bg-[#FAF6EC] p-4">
                <Bilingual
                  en="Markets with Better Prices"
                  kn="ಉತ್ತಮ ಬೆಲೆ ಇರುವ ಮಾರುಕಟ್ಟೆಗಳು"
                  enClassName="text-xs font-semibold text-[#6E5320]"
                  knClassName="text-[10px] text-[#6E5320]"
                />
                <div className="mt-3 space-y-2">
                  {discovery.better_markets.slice(0, 4).map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-white px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-[#1B3B24]">
                        <span>{item.commodity}</span>
                        <span className="text-[#2F6B3F]">+₹{item.spread_per_kg}/kg spread</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#5A6D5E]">
                        {item.low_market} (₹{item.low_price}) →{' '}
                        <strong className="text-[#2F6B3F]">
                          {item.best_market} (₹{item.best_price})
                        </strong>
                      </div>
                      {onFindBuyersForCrop && (
                        <button
                          type="button"
                          onClick={() => onFindBuyersForCrop(item.commodity)}
                          className="mt-1 text-[10px] font-semibold text-[#2F6B3F] underline"
                        >
                          Match buyers for {item.commodity} →
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
