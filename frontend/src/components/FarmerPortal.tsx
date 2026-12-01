import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Camera,
  CheckCircle2,
  ClipboardList,
  Globe,
  IndianRupee,
  MapPin,
  Phone,
  PlusCircle,
  RefreshCw,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Truck,
} from 'lucide-react'
import {
  api,
  type FarmerListing,
  type Grade,
  type ImpactMetrics,
  type MarketPriceRecord,
  type MarketRiskSummary,
  type MatchedListing,
  type NotificationRecord,
  type OfferRecord,
  type OptimizeResponse,
  type OrderRecord,
} from '../api/client'
import { getTranslations, SUPPORTED_LANGUAGES, type FarmerLang } from '../i18n'
import { VoiceAssistant, type VoiceDraft } from './VoiceAssistant'

type FarmerTab = 'home' | 'add' | 'find' | 'listings' | 'earnings'

const CROP_OPTIONS = ['Chrysanthemum', 'Tomato', 'Marigold', 'Jasmine', 'Onion', 'Potato']

export function FarmerPortal() {
  const [language, setLanguage] = useState<FarmerLang>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('belesiri_lang') : null
    return (saved as FarmerLang) || 'kn'
  })
  const [activeTab, setActiveTab] = useState<FarmerTab>('home')

  const [locations, setLocations] = useState<string[]>([
    'Chikkaballapur',
    'Devanahalli',
    'Doddaballapur',
    'Bengaluru',
    'Kolar',
    'Mandya',
  ])
  const [listings, setListings] = useState<FarmerListing[]>([])
  const [offers, setOffers] = useState<OfferRecord[]>([])
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [matches, setMatches] = useState<MatchedListing[]>([])
  const [marketPrices, setMarketPrices] = useState<MarketPriceRecord[]>([])
  const [marketHubs, setMarketHubs] = useState<MarketRiskSummary[]>([])
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [showNotifs, setShowNotifs] = useState(false)
  const [impact, setImpact] = useState<ImpactMetrics | null>(null)

  // Form state — preserved across language switches
  const [cropName, setCropName] = useState('Chrysanthemum')
  const [quantityKg, setQuantityKg] = useState('500')
  const [askingRate, setAskingRate] = useState('11')
  const [grade, setGrade] = useState<Grade>('B')
  const [locationName, setLocationName] = useState('Chikkaballapur')
  const [villageNote, setVillageNote] = useState('')
  const [harvestDate, setHarvestDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [hoursSinceHarvest, setHoursSinceHarvest] = useState('3')
  const [storageNote, setStorageNote] = useState('')
  const [farmerName, setFarmerName] = useState('Ramesh Gowda')
  const [farmerPhone, setFarmerPhone] = useState('+91 98451 22310')
  const [photoDataUrl, setPhotoDataUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [bannerMsg, setBannerMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Matching / Reroute state
  const [optimizeResult, setOptimizeResult] = useState<OptimizeResponse | null>(null)
  const [rejectedBuyerIds, setRejectedBuyerIds] = useState<number[]>([])
  const [extraDelayHours, setExtraDelayHours] = useState(0)
  const [findingBuyers, setFindingBuyers] = useState(false)

  const t = getTranslations(language)

  const handleLanguageChange = (nextLang: FarmerLang) => {
    setLanguage(nextLang)
    if (typeof window !== 'undefined') window.localStorage.setItem('belesiri_lang', nextLang)
    void api.saveLanguagePref(nextLang).catch(() => {})
  }

  const refreshAll = async () => {
    try {
      const [locs, lotRows, offerRows, orderRows, matchRows, notifRows, impactData] =
        await Promise.all([
          api.getLocations(),
          api.getListings({ includeSold: true }),
          api.getOffers(),
          api.getOrders(),
          api.getMatches(),
          api.getNotifications('farmer'),
          api.getImpact(),
        ])
      if (locs.length > 0) setLocations(locs)
      setListings(lotRows)
      setOffers(offerRows)
      setOrders(orderRows)
      setMatches(matchRows)
      setNotifications(notifRows)
      setImpact(impactData)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Server connection error')
    }
  }

  useEffect(() => {
    void refreshAll()
  }, [])

  const runBuyerMatch = async (
    commodity: string,
    origin: string,
    qty: number,
    lotGrade: Grade,
    hrs: number,
    rejectedIds: number[],
    delay: number
  ) => {
    setFindingBuyers(true)
    setErrorMsg(null)
    try {
      const [prices, riskRes, optRes, matchRows] = await Promise.all([
        api.getMarketPrices(commodity),
        api.getMarketRisk(commodity),
        rejectedIds.length > 0
          ? api.rerouteRescue({
              commodity,
              origin_hub: origin,
              quantity_kg: qty,
              grade: lotGrade,
              hours_since_harvest: hrs,
              rejected_buyer_ids: rejectedIds,
              extra_delay_hours: delay,
            })
          : api.optimizeRescue({
              commodity,
              origin_hub: origin,
              quantity_kg: qty,
              grade: lotGrade,
              hours_since_harvest: hrs,
              rejected_buyer_ids: [],
              extra_delay_hours: 0,
            }),
        api.getMatches(),
      ])
      setMarketPrices(prices)
      setMarketHubs(riskRes.hubs)
      setOptimizeResult(optRes)
      setMatches(matchRows)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to evaluate buyer matches')
    } finally {
      setFindingBuyers(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'find') {
      void runBuyerMatch(
        cropName,
        locationName,
        Number(quantityKg) || 500,
        grade,
        Number(hoursSinceHarvest) || 3,
        rejectedBuyerIds,
        extraDelayHours
      )
    }
  }, [activeTab])

  const submitProduce = async (override?: {
    crop?: string
    qty?: string
    loc?: string
    rate?: string
  }) => {
    setSubmitting(true)
    setErrorMsg(null)
    setBannerMsg(null)
    try {
      const finalCrop = override?.crop || cropName
      const finalQty = Number(override?.qty || quantityKg) || 500
      const finalLoc = override?.loc || locationName
      const finalRate = Number(override?.rate || askingRate) || 11

      const created = await api.createListing({
        farmer_name: farmerName.trim() || 'Farmer',
        farmer_phone: farmerPhone.trim() || '+91 98450 00000',
        crop_name: finalCrop,
        quantity_kg: finalQty,
        grade,
        asking_rate_per_kg: finalRate,
        location_name: finalLoc,
        village_note: villageNote.trim(),
        harvest_date: harvestDate,
        hours_since_harvest: Number(hoursSinceHarvest) || 2,
        storage_note: storageNote.trim(),
        photo_data_url: photoDataUrl,
      })

      setListings((prev) => [created, ...prev])
      setBannerMsg(t.savedSuccess)
      setRejectedBuyerIds([])
      setExtraDelayHours(0)
      setActiveTab('find')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSubmitting(false)
    }
  }

  const handleVoiceDraft = (draft: VoiceDraft, autoSubmit = false) => {
    if (draft.cropName) setCropName(draft.cropName)
    if (draft.quantityKg) setQuantityKg(draft.quantityKg)
    if (draft.locationName) setLocationName(draft.locationName)
    if (draft.askingRate) setAskingRate(draft.askingRate)

    if (autoSubmit) {
      void submitProduce({
        crop: draft.cropName,
        qty: draft.quantityKg,
        loc: draft.locationName,
        rate: draft.askingRate,
      })
    } else {
      setActiveTab('add')
    }
  }

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleOfferDecision = async (offerId: number, status: 'ACCEPTED' | 'DECLINED') => {
    try {
      const updated = await api.updateOfferStatus(offerId, status)
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
      if (status === 'ACCEPTED') {
        const nextOrders = await api.getOrders()
        setOrders(nextOrders)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Offer update failed')
    }
  }

  const handleListingToggle = async (lot: FarmerListing) => {
    const nextStatus = lot.status === 'AVAILABLE' ? 'SOLD' : 'AVAILABLE'
    try {
      const updated = await api.updateListingStatus(lot.id, nextStatus)
      setListings((prev) => prev.map((l) => (l.id === updated.id ? updated : l)))
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed')
    }
  }

  const handleListingDelete = async (id: number) => {
    try {
      await api.deleteListing(id)
      setListings((prev) => prev.filter((l) => l.id !== id))
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  const unreadNotifs = notifications.filter((n) => !n.is_read).length
  const totalListedKg = listings.reduce((sum, l) => sum + l.quantity_kg, 0)
  const activeValue = listings
    .filter((l) => l.status === 'AVAILABLE')
    .reduce((sum, l) => sum + l.quantity_kg * l.asking_rate_per_kg, 0)
  const confirmedOrdersValue = orders.reduce((sum, o) => sum + o.total_amount_inr, 0)

  return (
    <main className="mx-auto max-w-4xl px-4 pb-24 pt-5 sm:px-6 sm:pt-7">
      {/* Top Bar: Home Back Button + Notifications + 6-Language Switcher */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {activeTab !== 'home' && (
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CCB8] bg-white px-4 py-2 text-xs font-semibold text-[#1B3B24] shadow-xs transition hover:border-[#2F6B3F] hover:bg-[#F2F7F2]"
            >
              <ArrowLeft className="h-4 w-4 text-[#2F6B3F]" />
              <span>{t.homeBtn}</span>
            </button>
          )}
          <span className="text-xs font-semibold uppercase tracking-wide text-[#2F6B3F]">
            {t.portalTag}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowNotifs((v) => !v)}
            aria-label="Notifications"
            className="relative inline-flex items-center justify-center rounded-lg border border-[#D4CCB8] bg-white p-2 text-[#1B3B24] shadow-xs hover:border-[#2F6B3F]"
          >
            <Bell className="h-4 w-4 text-[#2F6B3F]" />
            {unreadNotifs > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#B84A39] text-[10px] font-bold text-white">
                {unreadNotifs}
              </span>
            )}
          </button>

          <label className="inline-flex items-center gap-2 rounded-lg border border-[#D4CCB8] bg-white px-3 py-2 text-xs font-medium text-[#1B3B24] shadow-xs">
            <Globe className="h-4 w-4 text-[#2F6B3F]" />
            <span className="sr-only">{t.languageLabel}</span>
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value as FarmerLang)}
              className="bg-transparent font-semibold text-[#1B3B24] focus:outline-none"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {showNotifs && notifications.length > 0 && (
        <div className="mb-5 space-y-2 rounded-xl border border-[#D8E2D7] bg-white p-4 shadow-xs">
          {notifications.slice(0, 4).map((n) => (
            <div
              key={n.id}
              className="flex items-start justify-between gap-3 rounded-lg bg-[#FAF8F2] px-3 py-2 text-xs"
            >
              <div>
                <div className="font-semibold text-[#1B3B24]">{n.title}</div>
                <div className="text-[#4A5E4F]">{n.message}</div>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => {
                    void api.markNotificationRead(n.id).then(() => {
                      setNotifications((prev) =>
                        prev.map((row) => (row.id === n.id ? { ...row, is_read: true } : row))
                      )
                    })
                  }}
                  className="shrink-0 text-[11px] font-semibold text-[#2F6B3F] underline"
                >
                  OK
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {bannerMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#C6DEC8] bg-[#EFF7F0] px-4 py-3 text-sm font-medium text-[#1B3B24]">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#2F6B3F]" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 rounded-xl border border-[#E6C5C0] bg-[#FDF3F1] px-4 py-3 text-sm text-[#8B382E]">
          {errorMsg}
        </div>
      )}

      {/* HOME: 4 Large Touch-Friendly Actions */}
      {activeTab === 'home' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
            <h1 className="fluid-h1 font-semibold text-[#1B3B24]">{t.greeting}</h1>
            <p className="fluid-body mt-1.5 text-[#4A5E4F]">{t.subGreeting}</p>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setActiveTab('add')}
              className="group flex items-center gap-4 rounded-2xl border border-[#D4E2D4] bg-white p-6 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#2F6B3F]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EBF4EC] text-[#2F6B3F] transition group-hover:bg-[#2F6B3F] group-hover:text-white">
                <PlusCircle className="h-7 w-7" />
              </span>
              <div>
                <div className="fluid-h2 font-semibold text-[#1B3B24]">{t.tileAdd}</div>
                <div className="fluid-small mt-0.5 text-[#5A6D5E]">{t.tileAddDesc}</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('find')}
              className="group flex items-center gap-4 rounded-2xl border border-[#D4E2D4] bg-white p-6 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#2F6B3F]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EBF4EC] text-[#2F6B3F] transition group-hover:bg-[#2F6B3F] group-hover:text-white">
                <Search className="h-7 w-7" />
              </span>
              <div>
                <div className="fluid-h2 font-semibold text-[#1B3B24]">{t.tileFind}</div>
                <div className="fluid-small mt-0.5 text-[#5A6D5E]">{t.tileFindDesc}</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('listings')}
              className="group flex items-center gap-4 rounded-2xl border border-[#DFD8C8] bg-white p-6 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#2F6B3F]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#F4EFE4] text-[#4E633D] transition group-hover:bg-[#2F6B3F] group-hover:text-white">
                <ClipboardList className="h-7 w-7" />
              </span>
              <div>
                <div className="fluid-h2 font-semibold text-[#1B3B24]">
                  {t.tileListings} ({listings.length})
                </div>
                <div className="fluid-small mt-0.5 text-[#5A6D5E]">{t.tileListingsDesc}</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('earnings')}
              className="group flex items-center gap-4 rounded-2xl border border-[#DFD8C8] bg-white p-6 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#2F6B3F]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#F4EFE4] text-[#4E633D] transition group-hover:bg-[#2F6B3F] group-hover:text-white">
                <IndianRupee className="h-7 w-7" />
              </span>
              <div>
                <div className="fluid-h2 font-semibold text-[#1B3B24]">{t.tileEarnings}</div>
                <div className="fluid-small mt-0.5 text-[#5A6D5E]">{t.tileEarningsDesc}</div>
              </div>
            </button>
          </section>
        </div>
      )}

      {/* TILE 1: ADD PRODUCE */}
      {activeTab === 'add' && (
        <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
          <h2 className="fluid-h1 font-semibold text-[#1B3B24]">{t.tileAdd}</h2>

          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              void submitProduce()
            }}
          >
            <div>
              <label className="block text-sm font-semibold text-[#1B3B24]">{t.cropLabel}</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {CROP_OPTIONS.map((crop) => (
                  <button
                    key={crop}
                    type="button"
                    onClick={() => setCropName(crop)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                      cropName === crop
                        ? 'border-[#2F6B3F] bg-[#2F6B3F] text-white'
                        : 'border-[#D4CCB8] bg-[#FAF8F2] text-[#1B3B24] hover:border-[#2F6B3F]'
                    }`}
                  >
                    {crop}
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                className="mt-2 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-semibold text-[#1B3B24]">{t.qtyLabel}</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={quantityKg}
                  onChange={(e) => setQuantityKg(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2.5 text-sm font-semibold text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#2F6B3F]">{t.rateLabel}</label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.5"
                  value={askingRate}
                  onChange={(e) => setAskingRate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#9EC0A4] bg-[#F2F7F2] px-3.5 py-2.5 text-sm font-bold text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#1B3B24]">{t.gradeLabel}</label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as Grade)}
                  className="mt-1.5 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2.5 text-sm text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                >
                  <option value="A">{t.gradeA}</option>
                  <option value="B">{t.gradeB}</option>
                  <option value="C">{t.gradeC}</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-semibold text-[#1B3B24]">
                  {t.locationLabel}
                </label>
                <select
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2.5 text-sm text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                >
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#1B3B24]">
                  {t.harvestDateLabel}
                </label>
                <input
                  type="date"
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2.5 text-sm text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#1B3B24]">
                  {t.harvestHoursLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={hoursSinceHarvest}
                  onChange={(e) => setHoursSinceHarvest(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-[#1B3B24]">
                  {t.farmerNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={farmerName}
                  onChange={(e) => setFarmerName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#1B3B24]">
                  {t.farmerPhoneLabel}
                </label>
                <input
                  type="tel"
                  required
                  value={farmerPhone}
                  onChange={(e) => setFarmerPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#4A5E4F]">
                  {t.villageLabel}
                </label>
                <input
                  type="text"
                  value={villageNote}
                  onChange={(e) => setVillageNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2 text-xs text-[#1B3B24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A5E4F]">
                  {t.storageLabel}
                </label>
                <input
                  type="text"
                  value={storageNote}
                  onChange={(e) => setStorageNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2 text-xs text-[#1B3B24]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#C9C1AC] bg-[#FAF8F2] p-3.5">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#2F6B3F] bg-white px-4 py-2 text-xs font-semibold text-[#2F6B3F] hover:bg-[#F2F7F2]">
                <Camera className="h-4 w-4" />
                <span>{t.photoLabel}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {photoDataUrl && (
                <img
                  src={photoDataUrl}
                  alt="Produce"
                  className="h-12 w-12 rounded-lg border border-[#D4CCB8] object-cover"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#2F6B3F] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#235230] disabled:opacity-60"
            >
              {submitting ? t.savingBtn : t.saveBtn}
            </button>
          </form>
        </section>
      )}

      {/* TILE 2: FIND BUYERS (Market Intelligence + Top 3 Net-Return Buyers + Reroute) */}
      {activeTab === 'find' && (
        <div className="space-y-5">
          {/* Crop selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5DA] bg-white p-5 shadow-xs">
            <div>
              <h2 className="fluid-h1 font-semibold text-[#1B3B24]">{t.tileFind}</h2>
              <p className="fluid-small text-[#5A6D5E]">
                {quantityKg} kg · {cropName} · {grade} · {locationName}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CROP_OPTIONS.map((crop) => (
                <button
                  key={crop}
                  type="button"
                  onClick={() => {
                    setCropName(crop)
                    setRejectedBuyerIds([])
                    setExtraDelayHours(0)
                    void runBuyerMatch(
                      crop,
                      locationName,
                      Number(quantityKg) || 500,
                      grade,
                      Number(hoursSinceHarvest) || 3,
                      [],
                      0
                    )
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    cropName.toLowerCase().includes(crop.toLowerCase())
                      ? 'border-[#2F6B3F] bg-[#2F6B3F] text-white'
                      : 'border-[#D4CCB8] bg-[#FAF8F2] text-[#1B3B24]'
                  }`}
                >
                  {crop}
                </button>
              ))}
            </div>
          </div>

          {/* Market Price Intelligence with Source & Timestamp */}
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-5 shadow-xs">
            <h3 className="text-base font-semibold text-[#1B3B24]">{t.marketInfoTitle}</h3>

            {marketPrices.length > 0 && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {marketPrices.map((mp) => (
                  <div
                    key={mp.id}
                    className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#1B3B24]">
                          {mp.market_name} ({mp.district})
                        </div>
                        <div className="text-[11px] text-[#5A6D5E]">
                          {mp.price_date} · {t.marketSourcePrefix} {mp.source}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          mp.trend === 'DOWN'
                            ? 'bg-[#FDF1EF] text-[#9C453B]'
                            : mp.trend === 'UP'
                              ? 'bg-[#EAF4EB] text-[#2F6B3F]'
                              : 'bg-[#F2EDE3] text-[#4A5E4F]'
                        }`}
                      >
                        {mp.trend === 'DOWN' ? (
                          <TrendingDown className="h-3 w-3" />
                        ) : mp.trend === 'UP' ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : null}
                        {mp.trend === 'DOWN'
                          ? t.trendDown
                          : mp.trend === 'UP'
                            ? t.trendUp
                            : t.trendStable}{' '}
                        ({mp.price_change_pct}%)
                      </span>
                    </div>

                    <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-lg bg-white p-2 text-center">
                      <div>
                        <div className="text-[10px] text-[#66756A]">{t.minPrice}</div>
                        <div className="font-semibold text-[#1B3B24]">₹{mp.min_price_per_kg}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#66756A]">{t.modalPrice}</div>
                        <div className="font-bold text-[#2F6B3F]">₹{mp.modal_price_per_kg}/kg</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#66756A]">{t.maxPrice}</div>
                        <div className="font-semibold text-[#1B3B24]">₹{mp.max_price_per_kg}</div>
                      </div>
                    </div>

                    <div className="mt-1.5 text-[10px] text-[#66756A]">
                      {t.marketUpdatedPrefix} {mp.last_updated.slice(0, 16).replace('T', ' ')}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {marketHubs.some((h) => h.risk_level === 'CRASH_ALERT') && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#E6BFB8] bg-[#FDF5F3] p-3 text-xs text-[#8B382E]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{marketHubs.find((h) => h.risk_level === 'CRASH_ALERT')?.advisory}</span>
              </div>
            )}
          </section>

          {/* Top 3 Buyer Recommendations */}
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#1B3B24]">{t.topBuyersTitle}</h3>
                <p className="text-xs text-[#5A6D5E]">{t.netReturnNote}</p>
              </div>
              {rejectedBuyerIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRejectedBuyerIds([])
                    setExtraDelayHours(0)
                    void runBuyerMatch(
                      cropName,
                      locationName,
                      Number(quantityKg) || 500,
                      grade,
                      Number(hoursSinceHarvest) || 3,
                      [],
                      0
                    )
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs font-medium text-[#1B3B24]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t.resetBtn}</span>
                </button>
              )}
            </div>

            {findingBuyers ? (
              <div className="mt-4 h-32 animate-pulse rounded-xl bg-[#F2EDE3]" />
            ) : optimizeResult?.ranked_alternatives.length ? (
              <div className="mt-4 space-y-3">
                {optimizeResult.ranked_alternatives.slice(0, 3).map((buyer, idx) => (
                  <div
                    key={buyer.buyer_id}
                    className={`rounded-xl border p-4 ${
                      idx === 0
                        ? 'border-[#2F6B3F] bg-[#F3F8F3]'
                        : 'border-[#E5DEC9] bg-[#FAF8F2]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              idx === 0
                                ? 'bg-[#2F6B3F] text-white'
                                : 'bg-[#E6DFCE] text-[#3F4A3C]'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <span className="rounded-md border border-[#D4CCB8] bg-white px-2 py-0.5 text-[10px] font-medium text-[#5A6D5E]">
                            {buyer.is_demo ? t.sampleBadge : t.liveBadge}
                          </span>
                        </div>
                        <h4 className="mt-1.5 text-base font-semibold text-[#1B3B24]">
                          {buyer.buyer_name}
                        </h4>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#4A5E4F]">
                          <Truck className="h-3.5 w-3.5 text-[#2F6B3F]" />
                          {buyer.buyer_type} · {buyer.hub_name} ({buyer.distance_km} km,{' '}
                          {buyer.transit_hours}h) · {buyer.phone}
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="text-xl font-bold text-[#2F6B3F]">
                          ₹{buyer.total_net_return.toLocaleString('en-IN')}
                        </div>
                        <div className="text-xs font-medium text-[#4A5E4F]">
                          ₹{buyer.breakdown.net_return_per_kg}/kg
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-white/90 p-2.5 text-xs sm:grid-cols-4">
                      <div>
                        <div className="text-[#66756A]">{t.grossOffer}</div>
                        <div className="font-semibold text-[#1B3B24]">
                          ₹{buyer.breakdown.gross_offer_per_kg}/kg
                        </div>
                      </div>
                      <div>
                        <div className="text-[#66756A]">{t.transportCost}</div>
                        <div className="font-semibold text-[#9C453B]">
                          -₹{buyer.breakdown.transport_per_kg}/kg
                        </div>
                      </div>
                      <div>
                        <div className="text-[#66756A]">{t.handlingComm}</div>
                        <div className="font-semibold text-[#9C453B]">
                          -₹
                          {(
                            buyer.breakdown.handling_per_kg + buyer.breakdown.commission_per_kg
                          ).toFixed(2)}
                          /kg
                        </div>
                      </div>
                      <div>
                        <div className="text-[#66756A]">{t.netReturn}</div>
                        <div className="font-bold text-[#2F6B3F]">
                          ₹{buyer.breakdown.net_return_per_kg}/kg
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 text-[11px] text-[#4A5E4F]">
                      <span className="font-semibold text-[#1B3B24]">{t.whySuitable}</span>{' '}
                      {buyer.reasons.join(' · ')}
                    </div>

                    {idx === 0 && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={() => {
                            const nextRej = [...rejectedBuyerIds, buyer.buyer_id]
                            const nextDelay = extraDelayHours + 2
                            setRejectedBuyerIds(nextRej)
                            setExtraDelayHours(nextDelay)
                            void runBuyerMatch(
                              cropName,
                              locationName,
                              Number(quantityKg) || 500,
                              grade,
                              Number(hoursSinceHarvest) || 3,
                              nextRej,
                              nextDelay
                            )
                          }}
                          className="rounded-lg border border-[#C9857B] bg-white px-4 py-2 text-xs font-semibold text-[#8B382E] hover:bg-[#FDF3F1]"
                        >
                          {t.rejectBtn}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-[#5A6D5E]">{t.noBuyers}</p>
            )}
          </section>

          {matches.length > 0 && (
            <section className="rounded-2xl border border-[#DFD8C8] bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-[#1B3B24]">
                {t.matchedDemandTitle} ({matches.length})
              </h3>
              <div className="mt-3 space-y-2">
                {matches.map((m, idx) => (
                  <div
                    key={`${m.requirement_id}-${m.listing_id}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECE6D8] bg-[#FAF8F2] px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#1B3B24]">
                        {m.buyer_name} ({m.buyer_category})
                      </div>
                      <div className="text-[#5A6D5E]">{m.match_reason}</div>
                    </div>
                    <span className="font-semibold text-[#2F6B3F]">
                      ₹{m.estimated_net_return_inr.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TILE 3: MY LISTINGS & INCOMING OFFERS */}
      {activeTab === 'listings' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
            <h2 className="fluid-h1 font-semibold text-[#1B3B24]">
              {t.activeListingsTitle} ({listings.length})
            </h2>
            <div className="mt-4 space-y-3">
              {listings.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] p-4"
                >
                  <div className="flex items-start gap-3">
                    {item.photo_data_url && (
                      <img
                        src={item.photo_data_url}
                        alt={item.crop_name}
                        className="h-12 w-12 rounded-lg border border-[#D4CCB8] object-cover"
                      />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#1B3B24]">
                          {item.crop_name}
                        </span>
                        <span className="rounded-md bg-[#E8F1E9] px-2 py-0.5 text-[11px] font-semibold text-[#2F6B3F]">
                          {item.grade}
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 text-[10px] text-[#5A6D5E]">
                          {item.is_demo ? t.sampleBadge : t.liveBadge}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#5A6D5E]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#2F6B3F]" />
                          {item.location_name}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-[#2F6B3F]" />
                          {item.farmer_phone}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-right">
                      <div className="text-sm font-bold text-[#2F6B3F]">
                        ₹{item.asking_rate_per_kg}/kg
                      </div>
                      <div className="text-xs text-[#5A6D5E]">{item.quantity_kg} kg</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleListingToggle(item)}
                      className="rounded-lg border border-[#D4CCB8] bg-white px-3 py-1.5 text-xs font-medium text-[#1B3B24] hover:border-[#2F6B3F]"
                    >
                      {item.status === 'AVAILABLE' ? t.markSoldBtn : t.relistBtn}
                    </button>
                    {!item.is_demo && (
                      <button
                        type="button"
                        onClick={() => void handleListingDelete(item.id)}
                        className="rounded-lg border border-[#E6C5C0] bg-white p-2 text-[#8B382E] hover:bg-[#FDF3F1]"
                        aria-label={t.removeBtn}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
            <h3 className="text-base font-semibold text-[#1B3B24]">
              {t.incomingOffersTitle} ({offers.length})
            </h3>
            <div className="mt-3 space-y-2.5">
              {offers.map((offer) => (
                <div
                  key={offer.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] p-4 text-xs"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#1B3B24]">
                      {offer.buyer_name} ({offer.buyer_location})
                    </div>
                    <div className="mt-0.5 text-[#4A5E4F]">
                      {offer.crop_name} · {offer.quantity_kg} kg @ ₹{offer.offered_price_per_kg}/kg
                      {offer.pickup_note ? ` · ${offer.pickup_note}` : ''}
                    </div>
                    <div className="mt-0.5 text-[#2F6B3F]">{offer.buyer_phone}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-[#D4CCB8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1B3B24]">
                      {offer.status}
                    </span>
                    {offer.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleOfferDecision(offer.id, 'ACCEPTED')}
                          className="rounded-lg bg-[#2F6B3F] px-3 py-1.5 font-semibold text-white hover:bg-[#245331]"
                        >
                          {t.acceptBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOfferDecision(offer.id, 'DECLINED')}
                          className="rounded-lg border border-[#D4CCB8] bg-white px-3 py-1.5 font-medium text-[#8B382E]"
                        >
                          {t.declineBtn}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TILE 4: MY EARNINGS & CONFIRMED ORDERS */}
      {activeTab === 'earnings' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
            <h2 className="fluid-h1 font-semibold text-[#1B3B24]">{t.tileEarnings}</h2>
            <p className="mt-1 text-xs text-[#5A6D5E]">{t.earningsDisclaimer}</p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#DCE5DA] bg-[#F4F8F4] p-4">
                <div className="text-xs font-medium text-[#4A5E4F]">{t.earningsTotalListed}</div>
                <div className="mt-1 text-2xl font-bold text-[#1B3B24]">
                  {totalListedKg.toLocaleString('en-IN')} kg
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE5DA] bg-[#F4F8F4] p-4">
                <div className="text-xs font-medium text-[#4A5E4F]">{t.earningsActiveValue}</div>
                <div className="mt-1 text-2xl font-bold text-[#2F6B3F]">
                  ₹{Math.round(activeValue).toLocaleString('en-IN')}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] p-4">
                <div className="text-xs font-medium text-[#4A5E4F]">
                  {t.earningsAcceptedOrders}
                </div>
                <div className="mt-1 text-2xl font-bold text-[#1B3B24]">
                  ₹{Math.round(confirmedOrdersValue).toLocaleString('en-IN')}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] p-4">
                <div className="text-xs font-medium text-[#4A5E4F]">{t.earningsAvoidedLoss}</div>
                <div className="mt-1 text-2xl font-bold text-[#2F6B3F]">
                  ₹{impact ? impact.total_avoided_loss_inr.toLocaleString('en-IN') : '—'}
                </div>
              </div>
            </div>
          </section>

          {orders.length > 0 && (
            <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
              <h3 className="text-base font-semibold text-[#1B3B24]">
                {t.ordersTitle} ({orders.length})
              </h3>
              <div className="mt-3 space-y-2.5">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#1B3B24]">
                        {ord.crop_name} · {ord.quantity_kg} kg → {ord.buyer_name}
                      </div>
                      <div className="text-[#5A6D5E]">
                        ₹{ord.agreed_price_per_kg}/kg · Total ₹
                        {ord.total_amount_inr.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <span className="rounded-md bg-[#E8F1E9] px-2.5 py-1 font-semibold text-[#2F6B3F]">
                      {ord.status}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <VoiceAssistant language={language} onApplyDraft={handleVoiceDraft} />
    </main>
  )
}
