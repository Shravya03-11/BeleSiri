import { useEffect, useMemo, useState } from 'react'
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Filter,
  Handshake,
  IndianRupee,
  Leaf,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Truck,
  User,
} from 'lucide-react'
import {
  api,
  type BuyerProfile,
  type BuyerRequirement,
  type FarmerListing,
  type Grade,
  type MarketPriceRecord,
  type MatchedListing,
  type OfferRecord,
  type OrderRecord,
  type PaymentRecord,
} from '../api/client'
import { Bilingual, CountUpNumber } from './Bilingual'
import { FreshnessMonitorPanel } from './FreshnessMonitorPanel'
import { HubsAndMap } from './HubsAndMap'
import { QualityReportModal } from './QualityReportModal'
import { TrackProduceTimeline } from './TrackProduceTimeline'
import { UpiPaymentModal } from './UpiPaymentModal'

type BuyerTab = 'discover' | 'requirements' | 'orders' | 'track' | 'profile' | 'market'

const BUYER_CATEGORIES = [
  'Wholesaler',
  'Wholesale Florist',
  'Garland Manufacturer',
  'Event Decorator',
  'Retailer',
  'Food Processor',
  'Flower Processor',
  'Bulk Purchaser',
]

export function BuyerPortal() {
  const [tab, setTab] = useState<BuyerTab>('discover')
  const [locations, setLocations] = useState<string[]>([
    'Bengaluru',
    'Devanahalli',
    'Doddaballapur',
    'Chikkaballapur',
    'Hosur',
    'Kolar',
    'Mandya',
  ])

  // Filters
  const [buyerLocation, setBuyerLocation] = useState('Bengaluru')
  const [cropSearch, setCropSearch] = useState('')
  const [districtFilter, setDistrictFilter] = useState('')
  const [gradeFilter, setGradeFilter] = useState<'' | Grade>('')
  const [minQtyFilter, setMinQtyFilter] = useState('')
  const [maxPriceFilter, setMaxPriceFilter] = useState('')
  const [maxDistanceKm, setMaxDistanceKm] = useState('150')
  const [includeSold, setIncludeSold] = useState(false)

  // Data
  const [listings, setListings] = useState<FarmerListing[]>([])
  const [requirements, setRequirements] = useState<BuyerRequirement[]>([])
  const [matches, setMatches] = useState<MatchedListing[]>([])
  const [offers, setOffers] = useState<OfferRecord[]>([])
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [buyers, setBuyers] = useState<BuyerProfile[]>([])
  const [marketPrices, setMarketPrices] = useState<MarketPriceRecord[]>([])
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [qualityListingId, setQualityListingId] = useState<number | null>(null)
  const [freshnessListingId, setFreshnessListingId] = useState<number | null>(null)
  const [payOrder, setPayOrder] = useState<OrderRecord | null>(null)
  const [trackIdentifier, setTrackIdentifier] = useState<string | number | null>(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<{ en: string; kn: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Contact & Offer modal
  const [contactIds, setContactIds] = useState<number[]>([])
  const [activeOfferLot, setActiveOfferLot] = useState<FarmerListing | null>(null)
  const [offerBuyerName, setOfferBuyerName] = useState('Bengaluru Fresh Procurement')
  const [offerBuyerPhone, setOfferBuyerPhone] = useState('+91 80 4112 0987')
  const [offerPrice, setOfferPrice] = useState('')
  const [offerQty, setOfferQty] = useState('')
  const [offerPickupNote, setOfferPickupNote] = useState('Morning truck pickup')

  // Buyer Requirement Form
  const [reqBuyerName, setReqBuyerName] = useState('Devanahalli Temple & Garland Collective')
  const [reqCategory, setReqCategory] = useState('Garland Manufacturer')
  const [reqPhone, setReqPhone] = useState('+91 80 2768 1042')
  const [reqLocation, setReqLocation] = useState('Devanahalli')
  const [reqCrop, setReqCrop] = useState('Chrysanthemum')
  const [reqQty, setReqQty] = useState('500')
  const [reqGrade, setReqGrade] = useState<Grade>('B')
  const [reqMaxPrice, setReqMaxPrice] = useState('14')
  const [reqDeliveryDate, setReqDeliveryDate] = useState('Today')
  const [reqNotes, setReqNotes] = useState('')

  // Buyer Registration Form
  const [regName, setRegName] = useState('')
  const [regCategory, setRegCategory] = useState('Wholesaler')
  const [regHub, setRegHub] = useState('Bengaluru')
  const [regPhone, setRegPhone] = useState('')
  const [regCrop, setRegCrop] = useState('Chrysanthemum')
  const [regOffer, setRegOffer] = useState('13')
  const [regCap, setRegCap] = useState('1000')

  // CSV Import Form
  const [csvText, setCsvText] = useState(
    'commodity,market,district,state,min_price,max_price,modal_price,price_date,unit\nTomato,Chikkaballapur APMC,Chikkaballapur,Karnataka,500,800,650,2026-12-01,quintal'
  )

  const loadWorkspace = async () => {
    setLoading(true)
    setError(null)
    try {
      const distNum = maxDistanceKm === 'all' ? null : Number(maxDistanceKm)
      const [
        locs,
        lotRows,
        reqRows,
        matchRows,
        offerRows,
        orderRows,
        buyerRows,
        priceRows,
        payRows,
      ] = await Promise.all([
        api.getLocations(),
        api.getListings({
          buyerLocation,
          crop: cropSearch,
          district: districtFilter || undefined,
          grade: gradeFilter,
          maxPrice: maxPriceFilter ? Number(maxPriceFilter) : null,
          maxDistanceKm: distNum,
          includeSold,
        }),
        api.getBuyerRequirements(),
        api.getMatches(),
        api.getOffers(),
        api.getOrders(),
        api.getBuyers(),
        api.getMarketPrices(),
        api.getPaymentsHistory(),
      ])
      if (locs.length > 0) setLocations(locs)
      setListings(lotRows)
      setRequirements(reqRows)
      setMatches(matchRows)
      setOffers(offerRows)
      setOrders(orderRows)
      setBuyers(buyerRows)
      setMarketPrices(priceRows)
      setPayments(payRows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Buyer Portal')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadWorkspace()
  }, [buyerLocation, cropSearch, districtFilter, gradeFilter, maxPriceFilter, maxDistanceKm, includeSold])

  const filteredListings = useMemo(() => {
    if (!minQtyFilter) return listings
    const minKg = Number(minQtyFilter)
    return listings.filter((l) => l.quantity_kg >= minKg)
  }, [listings, minQtyFilter])

  const toggleContact = (id: number) => {
    setContactIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const openOfferModal = (lot: FarmerListing) => {
    setActiveOfferLot(lot)
    setOfferPrice(String(lot.asking_rate_per_kg))
    setOfferQty(String(lot.quantity_kg))
    setNotice(null)
  }

  const submitOffer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeOfferLot) return
    setError(null)
    try {
      const created = await api.createOffer({
        listing_id: activeOfferLot.id,
        buyer_name: offerBuyerName.trim(),
        buyer_phone: offerBuyerPhone.trim(),
        buyer_location: buyerLocation,
        offered_price_per_kg: Number(offerPrice) || activeOfferLot.asking_rate_per_kg,
        quantity_kg: Number(offerQty) || activeOfferLot.quantity_kg,
        pickup_note: offerPickupNote.trim(),
      })
      setOffers((prev) => [created, ...prev])
      setNotice({
        en: `Offer sent to ${activeOfferLot.farmer_name} (${created.quantity_kg} kg @ ₹${created.offered_price_per_kg}/kg).`,
        kn: `${activeOfferLot.farmer_name} ಅವರಿಗೆ ಪ್ರಸ್ತಾವನೆ ಕಳುಹಿಸಲಾಗಿದೆ (${created.quantity_kg} ಕೆಜಿ @ ₹${created.offered_price_per_kg}/ಕೆಜಿ).`,
      })
      setActiveOfferLot(null)
      setTab('orders')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit offer')
    }
  }

  const handleOfferStatus = async (
    offerId: number,
    status: 'ACCEPTED' | 'DECLINED' | 'COMPLETED'
  ) => {
    try {
      const updated = await api.updateOfferStatus(offerId, status)
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
      if (status === 'ACCEPTED') {
        const ordRows = await api.getOrders()
        setOrders(ordRows)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update offer status')
    }
  }

  const handleOrderProgress = async (
    orderId: number,
    status: 'PICKUP_SCHEDULED' | 'DISPATCHED' | 'COMPLETED'
  ) => {
    try {
      const updated = await api.updateOrderStatus(orderId, status)
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order')
    }
  }

  const submitRequirement = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    try {
      const created = await api.createBuyerRequirement({
        buyer_name: reqBuyerName.trim(),
        buyer_category: reqCategory,
        buyer_phone: reqPhone.trim(),
        location_name: reqLocation,
        crop_name: reqCrop.trim(),
        required_quantity_kg: Number(reqQty) || 100,
        acceptable_grade: reqGrade,
        max_price_per_kg: Number(reqMaxPrice) || 10,
        delivery_date: reqDeliveryDate.trim() || 'Today',
        notes: reqNotes.trim(),
      })
      const updatedMatches = await api.getMatches()
      setRequirements((prev) => [created, ...prev])
      setMatches(updatedMatches)
      setNotice({
        en: `Registered purchase requirement for ${created.required_quantity_kg} kg ${created.crop_name}.`,
        kn: `${created.required_quantity_kg} ಕೆಜಿ ${created.crop_name} ಖರೀದಿ ಬೇಡಿಕೆ ನೋಂದಣಿಯಾಗಿದೆ.`,
      })
      setReqNotes('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register requirement')
    }
  }

  const submitBuyerProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    try {
      const created = await api.registerBuyer({
        name: regName.trim(),
        buyer_type: regCategory,
        hub_name: regHub,
        district: regHub,
        phone: regPhone.trim(),
        commodity: regCrop.toLowerCase(),
        accepted_grades: ['A', 'B'],
        offer_price_per_kg: Number(regOffer) || 12,
        available_capacity_kg: Number(regCap) || 500,
        handling_cost_per_kg: 0.5,
        commission_pct: 0.02,
      })
      setBuyers((prev) => [created, ...prev])
      setOfferBuyerName(created.name)
      setOfferBuyerPhone(created.phone)
      setRegName('')
      setRegPhone('')
      setNotice({
        en: `Buyer profile "${created.name}" registered.`,
        kn: `ಖರೀದಿದಾರರ ಪ್ರೊಫೈಲ್ "${created.name}" ನೋಂದಣಿಯಾಗಿದೆ.`,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Buyer registration failed')
    }
  }

  const handleSyncAgmarknet = async () => {
    setNotice(null)
    try {
      const res = await api.syncAgmarknet()
      const prices = await api.getMarketPrices()
      setMarketPrices(prices)
      setNotice({ en: res.message, kn: 'ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಮಾಹಿತಿ ನವೀಕರಿಸಲಾಗಿದೆ.' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Market sync failed')
    }
  }

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    try {
      const res = await api.importMarketCsv(csvText)
      const prices = await api.getMarketPrices()
      setMarketPrices(prices)
      setNotice({
        en: `Imported ${res.imported_count} market price rows from CSV.`,
        kn: `CSV ಮೂಲಕ ${res.imported_count} ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಸಾಲುಗಳನ್ನು ಆಮದು ಮಾಡಲಾಗಿದೆ.`,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed')
    }
  }

  const completedTransactions = orders.filter((o) => o.status === 'COMPLETED')
  const totalSpendInr = completedTransactions.reduce((s, o) => s + o.total_amount_inr, 0)

  return (
    <div className="bg-agri-buyer min-h-[calc(100vh-58px)] w-full overflow-x-hidden">
      <main className="animate-page-reveal mx-auto w-full max-w-7xl min-w-0 px-3 py-4 sm:px-6 sm:py-6">
      {/* Header & Procurement Tabs */}
      <section className="rounded-2xl border border-[#DFD8C8] bg-[#FFFEFA]/92 p-4 shadow-xs backdrop-blur-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#2F6B3F]">
              <Briefcase className="h-4 w-4" />
              <Bilingual en="Buyer Procurement Desk" kn="ಖರೀದಿದಾರರ ವಿಭಾಗ" inline />
            </div>
            <Bilingual
              en="Direct Farm Produce Discovery & Procurement"
              kn="ರೈತರಿಂದ ನೇರ ಕೃಷಿ ಉತ್ಪನ್ನಗಳ ಖರೀದಿ ಮತ್ತು ಆರ್ಡರ್ ನಿರ್ವಹಣೆ"
              enClassName="fluid-h1 mt-1 font-semibold text-[#1B3B24]"
              knClassName="text-xs font-medium text-[#4A6852]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['discover', `Browse Produce (${filteredListings.length})`, 'ಬೆಳೆ ಹುಡುಕಿ', Search],
                ['requirements', `Demand & Matches (${matches.length})`, 'ಬೇಡಿಕೆ', Filter],
                ['orders', `Orders & UPI (${orders.length})`, 'ಆರ್ಡರ್ ಮತ್ತು ಪಾವತಿ', ClipboardCheck],
                ['track', 'Track Shipments & Hubs', 'ಸಾಗಣೆ ಮತ್ತು ಕೇಂದ್ರ', Truck],
                ['profile', `Buyer Network (${buyers.length})`, 'ಖರೀದಿದಾರರು', Building2],
                ['market', `Market Data (${marketPrices.length})`, 'ಮಾರುಕಟ್ಟೆ ದರ', Database],
              ] as const
            ).map(([key, en, kn, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-left text-xs transition-all active:scale-[0.98] ${
                  tab === key
                    ? 'bg-[#2F6B3F] text-white shadow-xs'
                    : 'border border-[#D8D0BE] bg-[#FAF8F2] text-[#1B3B24] hover:border-[#2F6B3F]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <Bilingual
                  en={en}
                  kn={kn}
                  enClassName="font-semibold"
                  knClassName={`text-[10px] ${tab === key ? 'text-white/85' : 'text-[#5A6D5E]'}`}
                />
              </button>
            ))}
          </div>
        </div>
      </section>

      {notice && (
        <div className="animate-success-pop mt-4 flex items-start gap-2.5 rounded-xl border border-[#C6DEC8] bg-[#EFF7F0] px-4 py-3 text-xs text-[#1B3B24]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6B3F]" />
          <Bilingual en={notice.en} kn={notice.kn} enClassName="font-semibold" knClassName="text-[11px]" />
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-[#E6C5C0] bg-[#FDF3F1] px-4 py-2.5 text-xs text-[#8B382E]">
          {error}
        </div>
      )}

      {/* TAB 1: BROWSE PRODUCE */}
      {tab === 'discover' && (
        <div className="mt-5 space-y-5">
          <section className="grid gap-3 rounded-2xl border border-[#DFD8C8] bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6">
            <div>
              <Bilingual
                en="Your Location"
                kn="ನಿಮ್ಮ ಸ್ಥಳ"
                enClassName="text-[11px] font-semibold text-[#3C5040]"
                knClassName="text-[9px]"
              />
              <select
                value={buyerLocation}
                onChange={(e) => setBuyerLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs font-medium text-[#1B3B24]"
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Bilingual
                en="Crop & District"
                kn="ಬೆಳೆ ಮತ್ತು ಜಿಲ್ಲೆ"
                enClassName="text-[11px] font-semibold text-[#3C5040]"
                knClassName="text-[9px]"
              />
              <div className="mt-1 flex gap-1.5">
                <input
                  type="search"
                  value={cropSearch}
                  onChange={(e) => setCropSearch(e.target.value)}
                  placeholder="Crop..."
                  className="w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
                />
                <select
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                  className="w-24 rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-1.5 py-1.5 text-[11px] text-[#1B3B24]"
                >
                  <option value="">All Dist.</option>
                  <option value="Chikkaballapur">Chikkaballapur</option>
                  <option value="Bengaluru Rural">B. Rural</option>
                  <option value="Bengaluru">Bengaluru</option>
                </select>
              </div>
            </div>

            <div>
              <Bilingual
                en="Quality Grade"
                kn="ಗುಣಮಟ್ಟ"
                enClassName="text-[11px] font-semibold text-[#3C5040]"
                knClassName="text-[9px]"
              />
              <select
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value as '' | Grade)}
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
              >
                <option value="">All Grades</option>
                <option value="A">Grade A</option>
                <option value="B">Grade B</option>
                <option value="C">Grade C</option>
              </select>
            </div>

            <div>
              <Bilingual
                en="Min Qty (kg)"
                kn="ಕನಿಷ್ಠ ಪ್ರಮಾಣ"
                enClassName="text-[11px] font-semibold text-[#3C5040]"
                knClassName="text-[9px]"
              />
              <input
                type="number"
                min={0}
                value={minQtyFilter}
                onChange={(e) => setMinQtyFilter(e.target.value)}
                placeholder="Any kg"
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
              />
            </div>

            <div>
              <Bilingual
                en="Max Price (₹/kg)"
                kn="ಗರಿಷ್ಠ ದರ"
                enClassName="text-[11px] font-semibold text-[#3C5040]"
                knClassName="text-[9px]"
              />
              <input
                type="number"
                min={1}
                value={maxPriceFilter}
                onChange={(e) => setMaxPriceFilter(e.target.value)}
                placeholder="Any ₹"
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
              />
            </div>

            <div>
              <Bilingual
                en="Distance & Status"
                kn="ದೂರ ಮತ್ತು ಸ್ಥಿತಿ"
                enClassName="text-[11px] font-semibold text-[#3C5040]"
                knClassName="text-[9px]"
              />
              <div className="mt-1 flex gap-1.5">
                <select
                  value={maxDistanceKm}
                  onChange={(e) => setMaxDistanceKm(e.target.value)}
                  className="w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2 py-1.5 text-xs text-[#1B3B24]"
                >
                  <option value="40">40 km</option>
                  <option value="80">80 km</option>
                  <option value="150">150 km</option>
                  <option value="all">All</option>
                </select>
                <button
                  type="button"
                  onClick={() => setIncludeSold((v) => !v)}
                  className={`shrink-0 rounded-lg border px-2 py-1.5 text-[10px] font-semibold ${
                    includeSold
                      ? 'border-[#2F6B3F] bg-[#EBF4EC] text-[#2F6B3F]'
                      : 'border-[#D4CCB8] bg-[#FAF8F2] text-[#5A6D5E]'
                  }`}
                >
                  {includeSold ? 'All' : 'Avail'}
                </button>
              </div>
            </div>
          </section>

          {loading ? (
            <div className="h-44 animate-pulse rounded-2xl bg-[#ECE6D8]" />
          ) : filteredListings.length === 0 ? (
            <div className="rounded-2xl border border-[#DFD8C8] bg-white p-8 text-center text-xs text-[#5A6D5E]">
              <Bilingual
                en={`No matching produce found from ${buyerLocation}. Try expanding your filters.`}
                kn={`${buyerLocation} ಹತ್ತಿರ ಹೊಂದಾಣಿಕೆಯ ಬೆಳೆಗಳಿಲ್ಲ. ದಯವಿಟ್ಟು ಫಿಲ್ಟರ್ ಬದಲಿಸಿ.`}
              />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredListings.map((lot) => {
                const contactOpen = contactIds.includes(lot.id)
                const totalLotVal = Math.round(lot.quantity_kg * lot.asking_rate_per_kg)
                return (
                  <article
                    key={lot.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#DFD8C8] bg-white p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          {lot.photo_data_url && (
                            <img
                              src={lot.photo_data_url}
                              alt={lot.crop_name}
                              className="h-14 w-14 rounded-lg border border-[#D4CCB8] object-cover"
                            />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h2 className="text-sm font-semibold text-[#1B3B24]">
                                {lot.crop_name}
                              </h2>
                              <span className="rounded-md bg-[#EAF2EA] px-2 py-0.5 text-[10px] font-semibold text-[#2F6B3F]">
                                Grade {lot.grade}
                              </span>
                              {lot.tracking_id && (
                                <span className="rounded-md border border-[#D4CCB8] bg-[#FAF8F2] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1B3B24]">
                                  {lot.tracking_id}
                                </span>
                              )}
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${
                                  lot.is_demo
                                    ? 'bg-[#F5EFE0] text-[#785E29]'
                                    : 'bg-[#E3F0E5] text-[#1B3B24]'
                                }`}
                              >
                                {lot.is_demo ? 'Sample Data · ಮಾದರಿ' : 'Farmer Listed · ರೈತರು'}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center gap-1.5 text-xs text-[#5A6D5E]">
                              <MapPin className="h-3.5 w-3.5 text-[#2F6B3F]" />
                              <span>
                                {lot.location_name} ({lot.district})
                                {lot.distance_km !== null
                                  ? ` · ${lot.distance_km} km (~${lot.estimated_travel_hours}h)`
                                  : ''}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl border border-[#D4E2D4] bg-[#F3F8F3] px-3 py-1.5 text-right">
                          <div className="text-sm font-bold text-[#2F6B3F]">
                            ₹{lot.asking_rate_per_kg}/kg
                          </div>
                          <div className="text-[10px] text-[#4A5E4F]">Farmer Rate · ದರ</div>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F2] p-2.5 text-[11px]">
                        <div>
                          <span className="text-[#66756A]">Quantity · ಪ್ರಮಾಣ</span>
                          <div className="font-semibold text-[#1B3B24]">{lot.quantity_kg} kg</div>
                        </div>
                        <div>
                          <span className="text-[#66756A]">Lot Total · ಮೌಲ್ಯ</span>
                          <div className="font-semibold text-[#1B3B24]">
                            ₹{totalLotVal.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div>
                          <span className="text-[#66756A]">Harvested · ಕಟಾವು</span>
                          <div className="font-semibold text-[#1B3B24]">
                            {lot.hours_since_harvest}h ago
                          </div>
                        </div>
                      </div>

                      {lot.storage_note && (
                        <p className="mt-2 text-[11px] text-[#5A6D5E]">
                          Storage: {lot.storage_note}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 border-t border-[#EFEAE0] pt-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => toggleContact(lot.id)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#2F6B3F] bg-[#F4F8F4] px-3 py-2 text-xs font-semibold text-[#2F6B3F] transition hover:bg-[#E7F0E7] active:scale-[0.98]"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          <Bilingual
                            en={contactOpen ? 'Hide Contact' : 'Contact Farmer'}
                            kn={contactOpen ? 'ಮರೆಮಾಡಿ' : 'ರೈತರ ಸಂಪರ್ಕ'}
                            inline
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => openOfferModal(lot)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2F6B3F] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#235230] active:scale-[0.98]"
                        >
                          <Handshake className="h-3.5 w-3.5" />
                          <Bilingual
                            en="Make Offer"
                            kn="ಪ್ರಸ್ತಾವನೆ ಕಳುಹಿಸಿ"
                            inline
                            knClassName="text-white/85"
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => setFreshnessListingId(lot.id)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#2F6B3F] bg-[#EEF6EE] px-2.5 py-2 text-[11px] font-semibold text-[#1F6E43]"
                        >
                          <Leaf className="h-3.5 w-3.5" />
                          Freshness
                        </button>

                        <button
                          type="button"
                          onClick={() => setQualityListingId(lot.id)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#D4CCB8] bg-white px-2.5 py-2 text-[11px] font-semibold text-[#1B3B24] hover:border-[#2F6B3F]"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5 text-[#2F6B3F]" />
                          QC
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTrackIdentifier(lot.tracking_id || lot.id)
                            setTab('track')
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#D4CCB8] bg-white px-2.5 py-2 text-[11px] font-semibold text-[#1B3B24] hover:border-[#2F6B3F]"
                        >
                          <Truck className="h-3.5 w-3.5 text-[#2F6B3F]" />
                          Track
                        </button>
                      </div>

                      {contactOpen && (
                        <div className="animate-modal-pop mt-2.5 rounded-xl border border-[#D4E2D4] bg-[#F5F9F5] p-3 text-xs text-[#1B3B24]">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <User className="h-3.5 w-3.5 text-[#2F6B3F]" />
                            {lot.farmer_name}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-[#2F6B3F]" />
                            <a
                              href={`tel:${lot.farmer_phone.replace(/\s+/g, '')}`}
                              className="font-semibold text-[#2F6B3F] underline"
                            >
                              {lot.farmer_phone}
                            </a>
                          </div>
                          {lot.village_note && (
                            <div className="mt-1 text-[11px] text-[#4A5E4F]">
                              Pickup: {lot.village_note}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REQUIREMENTS & MATCHING */}
      {tab === 'requirements' && (
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <section className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs lg:col-span-5">
            <Bilingual
              en="Post Purchase Requirement"
              kn="ಖರೀದಿ ಬೇಡಿಕೆ ನೋಂದಾಯಿಸಿ"
              enClassName="text-sm font-semibold text-[#1B3B24]"
              knClassName="text-[11px]"
            />
            <form onSubmit={submitRequirement} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C5040]">
                  Business Name · ವ್ಯಾಪಾರದ ಹೆಸರು
                </label>
                <input
                  type="text"
                  required
                  value={reqBuyerName}
                  onChange={(e) => setReqBuyerName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">Category</label>
                  <select
                    value={reqCategory}
                    onChange={(e) => setReqCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
                  >
                    {BUYER_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">Location</label>
                  <select
                    value={reqLocation}
                    onChange={(e) => setReqLocation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
                  >
                    {locations.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">
                    Crop · ಬೆಳೆ
                  </label>
                  <input
                    type="text"
                    required
                    value={reqCrop}
                    onChange={(e) => setReqCrop(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">
                    Phone · ಫೋನ್
                  </label>
                  <input
                    type="tel"
                    required
                    value={reqPhone}
                    onChange={(e) => setReqPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">Qty (kg)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={reqQty}
                    onChange={(e) => setReqQty(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">
                    Min Grade
                  </label>
                  <select
                    value={reqGrade}
                    onChange={(e) => setReqGrade(e.target.value as Grade)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2 py-1.5 text-xs text-[#1B3B24]"
                  >
                    <option value="A">Grade A</option>
                    <option value="B">Grade B</option>
                    <option value="C">Grade C</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">
                    Max ₹/kg
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="0.5"
                    value={reqMaxPrice}
                    onChange={(e) => setReqMaxPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">
                    Delivery Date
                  </label>
                  <input
                    type="text"
                    value={reqDeliveryDate}
                    onChange={(e) => setReqDeliveryDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">Notes</label>
                  <input
                    type="text"
                    value={reqNotes}
                    onChange={(e) => setReqNotes(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#2F6B3F] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#235230] active:scale-[0.98]"
              >
                <Bilingual
                  en="Register Demand & Match Lots"
                  kn="ಬೇಡಿಕೆ ನೋಂದಾಯಿಸಿ ಮತ್ತು ಬೆಳೆಗಳನ್ನು ಹೊಂದಿಸಿ"
                  inline
                  knClassName="text-white/85"
                />
              </button>
            </form>
          </section>

          <section className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs">
              <Bilingual
                en={`Intelligent Matches (${matches.length})`}
                kn={`ಹೊಂದಾಣಿಕೆಯಾದ ರೈತರ ಬೆಳೆಗಳು (${matches.length})`}
                enClassName="text-sm font-semibold text-[#1B3B24]"
                knClassName="text-[11px]"
              />
              <div className="mt-3 space-y-2.5">
                {matches.map((m, i) => (
                  <div
                    key={`${m.requirement_id}-${m.listing_id}-${i}`}
                    className="rounded-xl border border-[#DCE5DA] bg-[#F6FAF6] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#1B3B24]">
                          {m.crop_name} (Grade {m.grade})
                        </span>
                        <span className="ml-2 text-[#4A5E4F]">
                          {m.farmer_name} ({m.farmer_location}) → {m.buyer_name} ({m.distance_km} km)
                        </span>
                      </div>
                      <span className="font-bold text-[#2F6B3F]">
                        Est. Net ₹{m.estimated_net_return_inr.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#4A5E4F]">{m.match_reason}</div>
                    <div className="mt-1 text-[11px] font-medium text-[#2F6B3F]">
                      Phone: {m.farmer_phone} · Available: {m.available_kg} kg
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs">
              <Bilingual
                en={`Posted Buyer Requirements (${requirements.length})`}
                kn={`ಪ್ರಕಟಿಸಿದ ಖರೀದಿ ಬೇಡಿಕೆಗಳು (${requirements.length})`}
                enClassName="text-sm font-semibold text-[#1B3B24]"
                knClassName="text-[11px]"
              />
              <div className="mt-3 divide-y divide-[#EFEAE0]">
                {requirements.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#1B3B24]">
                        {req.buyer_name} ({req.buyer_category})
                      </span>
                      <div className="text-[11px] text-[#5A6D5E]">
                        Needs {req.required_quantity_kg} kg {req.crop_name} · Min Grade{' '}
                        {req.acceptable_grade} · {req.location_name}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-[#2F6B3F]">
                        Max ₹{req.max_price_per_kg}/kg
                      </span>
                      <div className="text-[10px] text-[#5A6D5E]">
                        {req.delivery_date} · {req.is_demo ? 'Sample' : 'Buyer Submitted'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: OFFERS, ORDER TRACKING & TRANSACTION HISTORY */}
      {tab === 'orders' && (
        <div className="mt-5 space-y-5">
          {/* Summary strip */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#DFD8C8] bg-white p-4 shadow-xs">
              <Bilingual
                en="Active Offers"
                kn="ಸಕ್ರಿಯ ಪ್ರಸ್ತಾವನೆಗಳು"
                enClassName="text-xs font-semibold text-[#4A5E4F]"
                knClassName="text-[10px]"
              />
              <div className="mt-1 text-2xl font-bold text-[#1B3B24]">
                <CountUpNumber value={offers.length} />
              </div>
            </div>
            <div className="rounded-2xl border border-[#DFD8C8] bg-white p-4 shadow-xs">
              <Bilingual
                en="Confirmed Orders"
                kn="ಖಚಿತವಾದ ಆರ್ಡರ್‌ಗಳು"
                enClassName="text-xs font-semibold text-[#4A5E4F]"
                knClassName="text-[10px]"
              />
              <div className="mt-1 text-2xl font-bold text-[#2F6B3F]">
                <CountUpNumber value={orders.length} />
              </div>
            </div>
            <div className="rounded-2xl border border-[#DFD8C8] bg-white p-4 shadow-xs">
              <Bilingual
                en="Completed Volume Value"
                kn="ಪೂರ್ಣಗೊಂಡ ವಹಿವಾಟು ಮೌಲ್ಯ"
                enClassName="text-xs font-semibold text-[#4A5E4F]"
                knClassName="text-[10px]"
              />
              <div className="mt-1 text-2xl font-bold text-[#1B3B24]">
                <CountUpNumber value={totalSpendInr} prefix="₹" />
              </div>
            </div>
          </div>

          {/* Offers Table with Accept / Reject */}
          <section className="overflow-hidden rounded-2xl border border-[#DFD8C8] bg-white shadow-xs">
            <div className="border-b border-[#EFEAE0] px-5 py-4">
              <Bilingual
                en={`Offers (${offers.length})`}
                kn={`ಪ್ರಸ್ತಾವನೆಗಳು (${offers.length})`}
                enClassName="text-sm font-semibold text-[#1B3B24]"
                knClassName="text-[11px]"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F2] text-[11px] uppercase tracking-wider text-[#5A6D5E]">
                  <tr>
                    <th className="px-4 py-3">Produce &amp; Farmer</th>
                    <th className="px-4 py-3">Buyer</th>
                    <th className="px-4 py-3">Qty</th>
                    <th className="px-4 py-3">Offer Rate</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {offers.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#1B3B24]">{o.crop_name}</div>
                        <div className="text-[11px] text-[#5A6D5E]">
                          {o.farmer_name} ({o.farmer_location})
                        </div>
                      </td>
                      <td className="px-4 py-3">{o.buyer_name}</td>
                      <td className="px-4 py-3">{o.quantity_kg} kg</td>
                      <td className="px-4 py-3 font-semibold text-[#2F6B3F]">
                        ₹{o.offered_price_per_kg}/kg
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md border border-[#D4CCB8] bg-[#FAF8F2] px-2 py-0.5 text-[11px] font-semibold">
                          {o.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {o.status === 'PENDING' ? (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleOfferStatus(o.id, 'ACCEPTED')}
                              className="rounded-lg bg-[#2F6B3F] px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleOfferStatus(o.id, 'DECLINED')}
                              className="rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#8B382E]"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#66756A]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Orders & Transaction History */}
          <section className="overflow-hidden rounded-2xl border border-[#DFD8C8] bg-white shadow-xs">
            <div className="border-b border-[#EFEAE0] px-5 py-4">
              <Bilingual
                en={`Order Tracking & Transaction History (${orders.length})`}
                kn={`ಆರ್ಡರ್ ಟ್ರ್ಯಾಕಿಂಗ್ ಮತ್ತು ವಹಿವಾಟು ಇತಿಹಾಸ (${orders.length})`}
                enClassName="text-sm font-semibold text-[#1B3B24]"
                knClassName="text-[11px]"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F2] text-[11px] uppercase tracking-wider text-[#5A6D5E]">
                  <tr>
                    <th className="px-4 py-3">Crop</th>
                    <th className="px-4 py-3">Farmer</th>
                    <th className="px-4 py-3">Buyer</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Update Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {orders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="px-4 py-3 font-semibold text-[#1B3B24]">
                        {ord.crop_name} ({ord.quantity_kg} kg)
                      </td>
                      <td className="px-4 py-3">{ord.farmer_name}</td>
                      <td className="px-4 py-3">{ord.buyer_name}</td>
                      <td className="px-4 py-3 font-semibold text-[#2F6B3F]">
                        ₹{ord.total_amount_inr.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-[#E8F1E9] px-2 py-0.5 text-[11px] font-semibold text-[#2F6B3F]">
                          {ord.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setQualityListingId(ord.listing_id)}
                            className="rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1B3B24]"
                          >
                            Quality
                          </button>
                          {payments.some((p) => p.order_id === ord.id && p.status === 'PAID') ? (
                            <span className="rounded-lg bg-[#E8F4EC] px-2.5 py-1 text-[11px] font-bold text-[#1F6E43]">
                              UPI Paid · ರಶೀದಿ ಸಿದ್ಧ
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPayOrder(ord)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#2F6B3F] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#235230]"
                            >
                              <IndianRupee className="h-3 w-3" />
                              Pay UPI
                            </button>
                          )}
                          {ord.status === 'CONFIRMED' && (
                            <button
                              type="button"
                              onClick={() => void handleOrderProgress(ord.id, 'PICKUP_SCHEDULED')}
                              className="rounded-lg border border-[#2F6B3F] bg-[#F4F8F4] px-3 py-1 text-[11px] font-semibold text-[#2F6B3F]"
                            >
                              Schedule Pickup
                            </button>
                          )}
                          {ord.status === 'PICKUP_SCHEDULED' && (
                            <button
                              type="button"
                              onClick={() => void handleOrderProgress(ord.id, 'DISPATCHED')}
                              className="rounded-lg border border-[#2F6B3F] bg-[#F4F8F4] px-3 py-1 text-[11px] font-semibold text-[#2F6B3F]"
                            >
                              Mark Dispatched
                            </button>
                          )}
                          {ord.status === 'DISPATCHED' && (
                            <button
                              type="button"
                              onClick={() => void handleOrderProgress(ord.id, 'COMPLETED')}
                              className="rounded-lg bg-[#2F6B3F] px-3 py-1 text-[11px] font-semibold text-white"
                            >
                              Mark Completed
                            </button>
                          )}
                          {ord.status === 'COMPLETED' && (
                            <span className="text-[11px] font-medium text-[#5A6D5E]">Settled</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: TRACK SHIPMENTS & HUB ROUTE MAP */}
      {tab === 'track' && (
        <div className="mt-5 space-y-6">
          <HubsAndMap
            role="buyer"
            listings={listings}
            defaultOrigin={buyerLocation}
            onBookingCreated={() => void loadWorkspace()}
          />
          <TrackProduceTimeline
            listings={listings}
            initialIdentifier={trackIdentifier}
            role="buyer"
            actorName={offerBuyerName || 'Registered Buyer'}
            onOpenQualityReport={(id) => setQualityListingId(id)}
          />
        </div>
      )}

      {/* TAB 5: BUYER REGISTRATION & NETWORK */}
      {tab === 'profile' && (
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <section className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs lg:col-span-5">
            <Bilingual
              en="Register Buyer Business"
              kn="ಖರೀದಿದಾರರ ವ್ಯಾಪಾರ ನೋಂದಣಿ"
              enClassName="text-sm font-semibold text-[#1B3B24]"
              knClassName="text-[11px]"
            />
            <form onSubmit={submitBuyerProfile} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C5040]">
                  Business Name · ವ್ಯಾಪಾರದ ಹೆಸರು
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. Whitefield Floral Supplies"
                  className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">Category</label>
                  <select
                    value={regCategory}
                    onChange={(e) => setRegCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
                  >
                    {BUYER_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">Hub</label>
                  <select
                    value={regHub}
                    onChange={(e) => setRegHub(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
                  >
                    {locations.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">Phone</label>
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+91 80 4123 9988"
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">
                    Preferred Crop
                  </label>
                  <input
                    type="text"
                    required
                    value={regCrop}
                    onChange={(e) => setRegCrop(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">
                    Offer Rate (₹/kg)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={regOffer}
                    onChange={(e) => setRegOffer(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">
                    Daily Capacity (kg)
                  </label>
                  <input
                    type="number"
                    required
                    min={10}
                    value={regCap}
                    onChange={(e) => setRegCap(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#2F6B3F] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#235230]"
              >
                Register Buyer Profile · ಪ್ರೊಫೈಲ್ ನೋಂದಾಯಿಸಿ
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs lg:col-span-7">
            <Bilingual
              en={`Registered Buyers & Alternative Processors (${buyers.length})`}
              kn={`ನೋಂದಾಯಿತ ಖರೀದಿದಾರರು ಮತ್ತು ಸಂಸ್ಕರಣಾ ಘಟಕಗಳು (${buyers.length})`}
              enClassName="text-sm font-semibold text-[#1B3B24]"
              knClassName="text-[11px]"
            />
            <div className="mt-3 divide-y divide-[#EFEAE0]">
              {buyers.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#1B3B24]">
                      {b.name} ·{' '}
                      <span className="font-normal text-[#5A6D5E]">{b.buyer_type}</span>
                    </div>
                    <div className="text-[11px] text-[#5A6D5E]">
                      {b.hub_name} ({b.district}) · Crop: {b.commodity} · Grades:{' '}
                      {b.accepted_grades.join(', ')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-[#2F6B3F]">
                      ₹{b.offer_price_per_kg}/kg · Cap {b.available_capacity_kg} kg
                    </div>
                    <div className="text-[10px] text-[#66756A]">
                      {b.is_demo ? 'Sample Buyer' : 'Registered Buyer'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: MARKET DATA INTEGRATION */}
      {tab === 'market' && (
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <section className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs lg:col-span-5">
            <Bilingual
              en="AGMARKNET Sync & CSV Import"
              kn="AGMARKNET ಮಾರುಕಟ್ಟೆ ದರ ಮತ್ತು CSV ಆಮದು"
              enClassName="text-sm font-semibold text-[#1B3B24]"
              knClassName="text-[11px]"
            />
            <p className="mt-1 text-xs text-[#5A6D5E]">
              Sync live records when <code>DATA_GOV_API_KEY</code> is configured, or paste official
              AGMARKNET CSV rows below.
            </p>

            <button
              type="button"
              onClick={() => void handleSyncAgmarknet()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#2F6B3F] bg-[#F4F8F4] px-4 py-2 text-xs font-semibold text-[#2F6B3F] hover:bg-[#2F6B3F] hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sync AGMARKNET API</span>
            </button>

            <form onSubmit={handleImportCsv} className="mt-4 space-y-2.5">
              <label className="block text-[11px] font-semibold text-[#3C5040]">
                Paste CSV Rows (Quintal or kg)
              </label>
              <textarea
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] p-2.5 font-mono text-[11px] text-[#1B3B24]"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-[#2F6B3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#235230]"
              >
                Import CSV Market Prices
              </button>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#DFD8C8] bg-white shadow-xs lg:col-span-7">
            <div className="border-b border-[#EFEAE0] px-5 py-4">
              <Bilingual
                en={`Market Price Records (${marketPrices.length})`}
                kn={`ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ದಾಖಲೆಗಳು (${marketPrices.length})`}
                enClassName="text-sm font-semibold text-[#1B3B24]"
                knClassName="text-[11px]"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F2] text-[11px] uppercase tracking-wider text-[#5A6D5E]">
                  <tr>
                    <th className="px-4 py-2.5">Commodity</th>
                    <th className="px-4 py-2.5">Market</th>
                    <th className="px-4 py-2.5">Modal</th>
                    <th className="px-4 py-2.5">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {marketPrices.map((mp) => (
                    <tr key={mp.id}>
                      <td className="px-4 py-2.5 font-semibold text-[#1B3B24]">{mp.commodity}</td>
                      <td className="px-4 py-2.5">
                        {mp.market_name} ({mp.district})
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#2F6B3F]">
                        ₹{mp.modal_price_per_kg}/kg
                      </td>
                      <td className="px-4 py-2.5 text-[11px] text-[#5A6D5E]">
                        {mp.source} ({mp.price_date})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Make Offer Modal */}
      {activeOfferLot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B3B24]/35 p-4 backdrop-blur-[2px]">
          <div className="animate-modal-pop w-full max-w-md rounded-2xl border border-[#DFD8C8] bg-white p-6 shadow-xl">
            <Bilingual
              en={`Make Offer · ${activeOfferLot.crop_name}`}
              kn={`ಪ್ರಸ್ತಾವನೆ ಸಲ್ಲಿಸಿ · ${activeOfferLot.crop_name}`}
              enClassName="fluid-h2 font-semibold text-[#1B3B24]"
              knClassName="text-xs font-medium text-[#2F6B3F]"
            />
            <p className="mt-1 text-xs text-[#5A6D5E]">
              Farmer: {activeOfferLot.farmer_name} ({activeOfferLot.location_name}) · Asking ₹
              {activeOfferLot.asking_rate_per_kg}/kg
            </p>

            <form onSubmit={submitOffer} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C5040]">
                  Your Business Name · ವ್ಯಾಪಾರದ ಹೆಸರು
                </label>
                <input
                  type="text"
                  required
                  value={offerBuyerName}
                  onChange={(e) => setOfferBuyerName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2 text-xs text-[#1B3B24]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">
                    Offer Price (₹/kg)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="0.5"
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#9EC0A4] bg-[#F2F7F2] px-3 py-2 text-xs font-bold text-[#1B3B24]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">
                    Quantity (kg)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={offerQty}
                    onChange={(e) => setOfferQty(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2 text-xs text-[#1B3B24]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#3C5040]">
                  Contact Phone · ದೂರವಾಣಿ
                </label>
                <input
                  type="tel"
                  required
                  value={offerBuyerPhone}
                  onChange={(e) => setOfferBuyerPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2 text-xs text-[#1B3B24]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#3C5040]">
                  Pickup Note · ಪಿಕಪ್ ವಿವರ
                </label>
                <input
                  type="text"
                  value={offerPickupNote}
                  onChange={(e) => setOfferPickupNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2 text-xs text-[#1B3B24]"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveOfferLot(null)}
                  className="flex-1 rounded-xl border border-[#D4CCB8] bg-white px-4 py-2 text-xs font-semibold text-[#4A5E4F]"
                >
                  Cancel · ರದ್ದು
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#2F6B3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#235230]"
                >
                  Send Offer · ಕಳುಹಿಸಿ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <QualityReportModal
        listingId={qualityListingId}
        role="buyer"
        buyerName={offerBuyerName}
        onClose={() => setQualityListingId(null)}
        onDecisionSaved={() => void loadWorkspace()}
      />

      {freshnessListingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B3B24]/45 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto">
            <FreshnessMonitorPanel
              listingId={freshnessListingId}
              role="buyer"
              actorName={offerBuyerName}
              onClose={() => setFreshnessListingId(null)}
              onUpdated={() => void loadWorkspace()}
            />
          </div>
        </div>
      )}

      <UpiPaymentModal
        order={payOrder}
        buyerName={offerBuyerName}
        onClose={() => setPayOrder(null)}
        onPaymentSettled={() => void loadWorkspace()}
      />
    </main>
    </div>
  )
}
