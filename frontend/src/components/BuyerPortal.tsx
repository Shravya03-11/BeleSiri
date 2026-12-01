import { useEffect, useState } from 'react'
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Filter,
  Handshake,
  MapPin,
  Phone,
  RefreshCw,
  Search,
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
} from '../api/client'

type BuyerTab = 'discover' | 'requirements' | 'orders' | 'profile' | 'market'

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
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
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
      const [locs, lotRows, reqRows, matchRows, offerRows, orderRows, buyerRows, priceRows] =
        await Promise.all([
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
        ])
      if (locs.length > 0) setLocations(locs)
      setListings(lotRows)
      setRequirements(reqRows)
      setMatches(matchRows)
      setOffers(offerRows)
      setOrders(orderRows)
      setBuyers(buyerRows)
      setMarketPrices(priceRows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Buyer Portal')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadWorkspace()
  }, [buyerLocation, cropSearch, districtFilter, gradeFilter, maxPriceFilter, maxDistanceKm, includeSold])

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
      setNotice(
        `Offer submitted to ${activeOfferLot.farmer_name} (${created.quantity_kg} kg @ ₹${created.offered_price_per_kg}/kg).`
      )
      setActiveOfferLot(null)
      setTab('orders')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit offer')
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
      setNotice(`Registered demand for ${created.required_quantity_kg} kg ${created.crop_name}.`)
      setReqNotes('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post requirement')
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
      setNotice(`Buyer profile "${created.name}" registered and active for matching.`)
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
      setNotice(res.message)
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
      setNotice(`Imported ${res.imported_count} market price rows (Source: CSV Import).`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed')
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Header & Tabs */}
      <section className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#2F6B3F]">
              <Briefcase className="h-4 w-4" />
              <span>Buyer &amp; Procurement Portal</span>
            </div>
            <h1 className="fluid-h1 mt-1 font-semibold text-[#1B3B24]">
              Direct Farm Produce Discovery &amp; Procurement
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['discover', `Browse Produce (${listings.length})`, Search],
                ['requirements', `Demand & Matches (${matches.length})`, Filter],
                ['orders', `Offers & Orders (${offers.length})`, ClipboardCheck],
                ['profile', `Buyer Network (${buyers.length})`, Building2],
                ['market', `Market Data (${marketPrices.length})`, Database],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  tab === key
                    ? 'bg-[#2F6B3F] text-white'
                    : 'border border-[#D8D0BE] bg-[#FAF8F2] text-[#1B3B24] hover:border-[#2F6B3F]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {notice && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#C6DEC8] bg-[#EFF7F0] px-4 py-2.5 text-xs font-medium text-[#1B3B24]">
          <CheckCircle2 className="h-4 w-4 text-[#2F6B3F]" />
          <span>{notice}</span>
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
              <label className="block text-[11px] font-semibold text-[#3C5040]">
                Buyer Location
              </label>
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
              <label className="block text-[11px] font-semibold text-[#3C5040]">Crop</label>
              <input
                type="search"
                value={cropSearch}
                onChange={(e) => setCropSearch(e.target.value)}
                placeholder="Chrysanthemum, Tomato..."
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C5040]">District</label>
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
              >
                <option value="">All Districts</option>
                <option value="Chikkaballapur">Chikkaballapur</option>
                <option value="Bengaluru Rural">Bengaluru Rural</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Kolar">Kolar</option>
                <option value="Mandya">Mandya</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C5040]">Grade</label>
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
              <label className="block text-[11px] font-semibold text-[#3C5040]">
                Max Rate (₹/kg)
              </label>
              <input
                type="number"
                min={1}
                value={maxPriceFilter}
                onChange={(e) => setMaxPriceFilter(e.target.value)}
                placeholder="Any"
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2.5 py-1.5 text-xs text-[#1B3B24]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C5040]">
                Distance &amp; Status
              </label>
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
          ) : listings.length === 0 ? (
            <div className="rounded-2xl border border-[#DFD8C8] bg-white p-8 text-center text-xs text-[#5A6D5E]">
              No matching lots found from {buyerLocation}. Try expanding the distance or clearing filters.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {listings.map((lot) => {
                const contactOpen = contactIds.includes(lot.id)
                const totalLotVal = Math.round(lot.quantity_kg * lot.asking_rate_per_kg)
                return (
                  <article
                    key={lot.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#DFD8C8] bg-white p-4 shadow-xs"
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
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${
                                  lot.is_demo
                                    ? 'bg-[#F5EFE0] text-[#785E29]'
                                    : 'bg-[#E3F0E5] text-[#1B3B24]'
                                }`}
                              >
                                {lot.is_demo ? 'Sample Data' : 'Farmer Submitted'}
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
                          <div className="text-[10px] text-[#4A5E4F]">Asking Rate</div>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F2] p-2.5 text-[11px]">
                        <div>
                          <span className="text-[#66756A]">Quantity</span>
                          <div className="font-semibold text-[#1B3B24]">{lot.quantity_kg} kg</div>
                        </div>
                        <div>
                          <span className="text-[#66756A]">Est. Value</span>
                          <div className="font-semibold text-[#1B3B24]">
                            ₹{totalLotVal.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div>
                          <span className="text-[#66756A]">Harvested</span>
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
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#2F6B3F] bg-[#F4F8F4] px-3 py-1.5 text-xs font-semibold text-[#2F6B3F] hover:bg-[#E7F0E7]"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {contactOpen ? 'Hide Farmer' : 'Farmer Details'}
                        </button>

                        <button
                          type="button"
                          onClick={() => openOfferModal(lot)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2F6B3F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#235230]"
                        >
                          <Handshake className="h-3.5 w-3.5" />
                          Make Offer
                        </button>
                      </div>

                      {contactOpen && (
                        <div className="mt-2.5 rounded-xl border border-[#D4E2D4] bg-[#F5F9F5] p-3 text-xs text-[#1B3B24]">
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
            <h2 className="text-sm font-semibold text-[#1B3B24]">Post Purchase Requirement</h2>
            <form onSubmit={submitRequirement} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C5040]">
                  Business Name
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
                  <label className="block text-[11px] font-semibold text-[#3C5040]">Crop</label>
                  <input
                    type="text"
                    required
                    value={reqCrop}
                    onChange={(e) => setReqCrop(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1B3B24]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5040]">Phone</label>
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
                className="w-full rounded-lg bg-[#2F6B3F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#235230]"
              >
                Register Demand &amp; Run Match
              </button>
            </form>
          </section>

          <section className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-[#1B3B24]">
                Compatible Farmer &amp; Requirement Matches ({matches.length})
              </h3>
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
              <h3 className="text-sm font-semibold text-[#1B3B24]">
                Registered Buyer Demand ({requirements.length})
              </h3>
              <div className="mt-3 divide-y divide-[#EFEAE0]">
                {requirements.map((req) => (
                  <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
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

      {/* TAB 3: OFFERS & ORDERS */}
      {tab === 'orders' && (
        <div className="mt-5 space-y-5">
          <section className="overflow-hidden rounded-2xl border border-[#DFD8C8] bg-white shadow-xs">
            <div className="border-b border-[#EFEAE0] px-5 py-4">
              <h2 className="text-sm font-semibold text-[#1B3B24]">
                Submitted Offers ({offers.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F2] text-[11px] uppercase tracking-wider text-[#5A6D5E]">
                  <tr>
                    <th className="px-4 py-3">Produce &amp; Farmer</th>
                    <th className="px-4 py-3">Buyer</th>
                    <th className="px-4 py-3">Qty</th>
                    <th className="px-4 py-3">Offer Rate</th>
                    <th className="px-4 py-3">Pickup Note</th>
                    <th className="px-4 py-3">Status</th>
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
                      <td className="px-4 py-3 text-[#5A6D5E]">{o.pickup_note || '—'}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-md border border-[#D4CCB8] bg-[#FAF8F2] px-2 py-0.5 text-[11px] font-semibold">
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#DFD8C8] bg-white shadow-xs">
            <div className="border-b border-[#EFEAE0] px-5 py-4">
              <h2 className="text-sm font-semibold text-[#1B3B24]">
                Confirmed Orders &amp; History ({orders.length})
              </h2>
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
                    <th className="px-4 py-3 text-right">Action</th>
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
                      <td className="px-4 py-3">{ord.status}</td>
                      <td className="px-4 py-3 text-right">
                        {ord.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={() => {
                              void api.updateOrderStatus(ord.id, 'COMPLETED').then((upd) => {
                                setOrders((prev) =>
                                  prev.map((row) => (row.id === upd.id ? upd : row))
                                )
                              })
                            }}
                            className="rounded-lg border border-[#2F6B3F] bg-[#F4F8F4] px-3 py-1 text-[11px] font-semibold text-[#2F6B3F] hover:bg-[#2F6B3F] hover:text-white"
                          >
                            Mark Completed
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: BUYER REGISTRATION & NETWORK */}
      {tab === 'profile' && (
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <section className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs lg:col-span-5">
            <h2 className="text-sm font-semibold text-[#1B3B24]">Register Buyer Business</h2>
            <form onSubmit={submitBuyerProfile} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C5040]">
                  Business Name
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
                className="w-full rounded-lg bg-[#2F6B3F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#235230]"
              >
                Register Buyer Profile
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs lg:col-span-7">
            <h3 className="text-sm font-semibold text-[#1B3B24]">
              Registered Buyers &amp; Alternative Processors ({buyers.length})
            </h3>
            <div className="mt-3 divide-y divide-[#EFEAE0]">
              {buyers.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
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

      {/* TAB 5: MARKET DATA INTEGRATION & CSV IMPORT */}
      {tab === 'market' && (
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <section className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs lg:col-span-5">
            <h2 className="text-sm font-semibold text-[#1B3B24]">
              AGMARKNET Sync &amp; CSV Import
            </h2>
            <p className="mt-1 text-xs text-[#5A6D5E]">
              Sync live records when <code>DATA_GOV_API_KEY</code> is configured, or import official
              AGMARKNET CSV rows directly.
            </p>

            <button
              type="button"
              onClick={() => void handleSyncAgmarknet()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#2F6B3F] bg-[#F4F8F4] px-4 py-2 text-xs font-semibold text-[#2F6B3F] hover:bg-[#2F6B3F] hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try AGMARKNET API Sync
            </button>

            <form onSubmit={handleImportCsv} className="mt-4 space-y-2.5">
              <label className="block text-[11px] font-semibold text-[#3C5040]">
                Paste CSV Rows (Quintal or kg)
              </label>
              <textarea
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] p-2.5 font-mono text-[11px] text-[#1B3B24]"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-[#2F6B3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#235230]"
              >
                Import CSV Market Prices
              </button>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#DFD8C8] bg-white shadow-xs lg:col-span-7">
            <div className="border-b border-[#EFEAE0] px-5 py-4">
              <h3 className="text-sm font-semibold text-[#1B3B24]">
                Cached &amp; Verified Market Prices ({marketPrices.length})
              </h3>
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
          <div className="w-full max-w-md rounded-2xl border border-[#DFD8C8] bg-white p-6 shadow-xl">
            <h3 className="fluid-h2 font-semibold text-[#1B3B24]">
              Make Offer · {activeOfferLot.crop_name}
            </h3>
            <p className="mt-1 text-xs text-[#5A6D5E]">
              Farmer: {activeOfferLot.farmer_name} ({activeOfferLot.location_name}) · Asking ₹
              {activeOfferLot.asking_rate_per_kg}/kg
            </p>

            <form onSubmit={submitOffer} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C5040]">
                  Your Business Name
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
                  Contact Phone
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
                  Pickup Note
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
                  className="flex-1 rounded-lg border border-[#D4CCB8] bg-white px-4 py-2 text-xs font-semibold text-[#4A5E4F]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-[#2F6B3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#235230]"
                >
                  Send Offer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}
