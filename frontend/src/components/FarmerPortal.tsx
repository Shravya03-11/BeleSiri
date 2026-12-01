import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Camera,
  CheckCircle2,
  CircleDot,
  ClipboardList,
  Flower,
  Flower2,
  IndianRupee,
  Leaf,
  MapPin,
  Phone,
  PlusCircle,
  RefreshCw,
  Search,
  Sprout,
  Sun,
  Trash2,
  TrendingDown,
  TrendingUp,
  Truck,
  Warehouse,
} from 'lucide-react'
import {
  api,
  type FarmerListing,
  type Grade,
  type ImpactMetrics,
  type MarketPriceRecord,
  type MarketRiskSummary,
  type MarketWatchAlert,
  type MatchedListing,
  type NotificationRecord,
  type OfferRecord,
  type OptimizeResponse,
  type OrderRecord,
  type PaymentRecord,
} from '../api/client'
import { Bilingual, CountUpNumber } from './Bilingual'
import { CropVisionCard } from './CropVisionCard'
import { FreshnessMonitorPanel } from './FreshnessMonitorPanel'
import { HubsAndMap } from './HubsAndMap'
import { QualityReportModal } from './QualityReportModal'
import { TrackProduceTimeline } from './TrackProduceTimeline'
import { VoiceAssistant, type VoiceDraft } from './VoiceAssistant'

type FarmerTab = 'home' | 'add' | 'find' | 'listings' | 'earnings' | 'track' | 'hubs'
type ListingFilter = 'all' | 'active' | 'matched' | 'pending_offers' | 'sold' | 'expired'

const CROP_PRESETS = [
  { value: 'Chrysanthemum', en: 'Chrysanthemum', kn: 'ಸೇವಂತಿಗೆ', icon: Flower2 },
  { value: 'Tomato', en: 'Tomatoes', kn: 'ಟೊಮೆಟೊ', icon: CircleDot },
  { value: 'Spinach', en: 'Spinach', kn: 'ಪಾಲಕ್ ಸೊಪ್ಪು', icon: Leaf },
  { value: 'Marigold', en: 'Marigold', kn: 'ಚೆಂಡು ಹೂವು', icon: Sun },
  { value: 'Jasmine', en: 'Jasmine', kn: 'ಮಲ್ಲಿಗೆ', icon: Flower },
  { value: 'Onion', en: 'Onions', kn: 'ಈರುಳ್ಳಿ', icon: Sprout },
  { value: 'Potato', en: 'Potatoes', kn: 'ಆಲೂಗಡ್ಡೆ', icon: Leaf },
]

interface FarmerPortalProps {
  shortcut?: { commodity: string; hub?: string; nonce: number } | null
  onOpenMarketIntelligence?: (commodity?: string) => void
  onOpenMarketWatch?: () => void
}

export function FarmerPortal({
  shortcut,
  onOpenMarketIntelligence,
  onOpenMarketWatch,
}: FarmerPortalProps) {
  const [activeTab, setActiveTab] = useState<FarmerTab>('home')
  const [listingFilter, setListingFilter] = useState<ListingFilter>('all')
  const [watchAlerts, setWatchAlerts] = useState<MarketWatchAlert[]>([])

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
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [trackTargetId, setTrackTargetId] = useState<string | number | null>(null)
  const [qualityModalListingId, setQualityModalListingId] = useState<number | null>(null)
  const [freshnessModalListingId, setFreshnessModalListingId] = useState<number | null>(null)
  const [visionRecId, setVisionRecId] = useState<number | null>(null)
  const [visionVariety, setVisionVariety] = useState('')

  // Add Produce Form state
  const [cropName, setCropName] = useState('Chrysanthemum')
  const [quantityKg, setQuantityKg] = useState('500')
  const [askingRate, setAskingRate] = useState('11')
  const [grade, setGrade] = useState<Grade>('B')
  const [locationName, setLocationName] = useState('Chikkaballapur')
  const [villageNote, setVillageNote] = useState('')
  const [harvestDate, setHarvestDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [harvestTime, setHarvestTime] = useState('06:30')
  const [hoursSinceHarvest, setHoursSinceHarvest] = useState('3')
  const [storageNote, setStorageNote] = useState('')
  const [farmerName, setFarmerName] = useState('Ramesh Gowda')
  const [farmerPhone, setFarmerPhone] = useState('+91 98451 22310')
  const [photoDataUrl, setPhotoDataUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [bannerMsg, setBannerMsg] = useState<{ en: string; kn: string } | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Find Buyers / Matching Engine state
  const [optimizeResult, setOptimizeResult] = useState<OptimizeResponse | null>(null)
  const [rejectedBuyerIds, setRejectedBuyerIds] = useState<number[]>([])
  const [extraDelayHours, setExtraDelayHours] = useState(0)
  const [findingBuyers, setFindingBuyers] = useState(false)

  const refreshAll = async () => {
    try {
      const [
        locs,
        lotRows,
        offerRows,
        orderRows,
        matchRows,
        notifRows,
        impactData,
        alertRows,
        payRows,
      ] = await Promise.all([
        api.getLocations(),
        api.getListings({ includeSold: true }),
        api.getOffers(),
        api.getOrders(),
        api.getMatches(),
        api.getNotifications('farmer'),
        api.getImpact(),
        api.getMarketWatchAlerts(false),
        api.getPaymentsHistory(),
      ])
      if (locs.length > 0) setLocations(locs)
      setListings(lotRows)
      setOffers(offerRows)
      setOrders(orderRows)
      setMatches(matchRows)
      setNotifications(notifRows)
      setImpact(impactData)
      setWatchAlerts(alertRows)
      setPayments(payRows)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach BeleSiri server')
    }
  }

  useEffect(() => {
    void refreshAll()
  }, [])

  useEffect(() => {
    if (!shortcut) return
    setCropName(shortcut.commodity)
    if (shortcut.hub && locations.includes(shortcut.hub)) {
      setLocationName(shortcut.hub)
    }
    setRejectedBuyerIds([])
    setExtraDelayHours(0)
    setActiveTab('find')
  }, [shortcut?.nonce])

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
      setErrorMsg(err instanceof Error ? err.message : 'Unable to calculate buyer matches')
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
        harvest_date: `${harvestDate} ${harvestTime}`,
        hours_since_harvest: Number(hoursSinceHarvest) || 2,
        storage_note: storageNote.trim(),
        variety: visionVariety,
        photo_data_url: photoDataUrl,
      })

      if (visionRecId) {
        await api
          .confirmVisionCrop({
            recognition_id: visionRecId,
            listing_id: created.id,
            confirmed_crop: finalCrop,
            variety: visionVariety,
            harvest_datetime: `${harvestDate}T${harvestTime || '08:00'}`,
            packaging_type: storageNote.trim() || 'Ventilated crates',
          })
          .catch(() => {})
        setVisionRecId(null)
      }

      setListings((prev) => [created, ...prev])
      setBannerMsg({
        en: `Saved ${created.quantity_kg} kg of ${created.crop_name} at ₹${created.asking_rate_per_kg}/kg!`,
        kn: `${created.quantity_kg} ಕೆಜಿ ${created.crop_name} (₹${created.asking_rate_per_kg}/ಕೆಜಿ) ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ!`,
      })
      setRejectedBuyerIds([])
      setExtraDelayHours(0)
      setActiveTab('find')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save produce listing')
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
        setBannerMsg({
          en: `Accepted offer from ${updated.buyer_name}. Order confirmed!`,
          kn: `${updated.buyer_name} ಪ್ರಸ್ತಾವನೆಯನ್ನು ಒಪ್ಪಿಕೊಳ್ಳಲಾಗಿದೆ. ಆರ್ಡರ್ ಖಚಿತವಾಗಿದೆ!`,
        })
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update offer')
    }
  }

  const handleListingToggle = async (lot: FarmerListing) => {
    const nextStatus = lot.status === 'AVAILABLE' ? 'SOLD' : 'AVAILABLE'
    try {
      const updated = await api.updateListingStatus(lot.id, nextStatus)
      setListings((prev) => prev.map((l) => (l.id === updated.id ? updated : l)))
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update status')
    }
  }

  const handleListingDelete = async (id: number) => {
    try {
      await api.deleteListing(id)
      setListings((prev) => prev.filter((l) => l.id !== id))
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete listing')
    }
  }

  const matchedListingIds = new Set(matches.map((m) => m.listing_id))
  const pendingOfferListingIds = new Set(
    offers.filter((o) => o.status === 'PENDING').map((o) => o.listing_id)
  )

  const categorizedListings = listings.filter((lot) => {
    const isExpired = lot.status === 'AVAILABLE' && lot.hours_since_harvest >= 36
    if (listingFilter === 'active') return lot.status === 'AVAILABLE' && !isExpired
    if (listingFilter === 'matched') return lot.status === 'AVAILABLE' && matchedListingIds.has(lot.id)
    if (listingFilter === 'sold') return lot.status === 'SOLD'
    if (listingFilter === 'expired')
      return lot.status === 'AVAILABLE' && (isExpired || !matchedListingIds.has(lot.id))
    return true
  })

  const pendingOffers = offers.filter((o) => o.status === 'PENDING')
  const completedOrders = orders.filter((o) => o.status === 'COMPLETED')
  const pendingPaymentOrders = orders.filter((o) => o.status !== 'COMPLETED')

  const totalEarningsInr = completedOrders.reduce((s, o) => s + o.total_amount_inr, 0)
  const pendingPaymentsInr = pendingPaymentOrders.reduce((s, o) => s + o.total_amount_inr, 0)
  const produceSoldKg =
    completedOrders.reduce((s, o) => s + o.quantity_kg, 0) +
    listings.filter((l) => l.status === 'SOLD').reduce((s, l) => s + l.quantity_kg, 0)

  const unreadNotifs = notifications.filter((n) => !n.is_read).length

  return (
    <div className="bg-agri-farmer min-h-[calc(100vh-64px)]">
      <main className="animate-page-reveal mx-auto max-w-4xl px-4 pb-24 pt-5 sm:px-6 sm:pt-7">
      {/* Top Bar: Home button + Portal Tag + Notifications */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {activeTab !== 'home' && (
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4CCB8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1B3B24] shadow-xs transition hover:-translate-y-0.5 hover:border-[#2F6B3F] active:scale-[0.98]"
            >
              <ArrowLeft className="h-4 w-4 text-[#2F6B3F]" />
              <Bilingual en="Home" kn="ಮುಖಪುಟ" inline knClassName="text-[#2F6B3F]" />
            </button>
          )}
          <Bilingual
            en="Farmer Portal"
            kn="ರೈತ ವಿಭಾಗ"
            enClassName="text-xs font-semibold uppercase tracking-wide text-[#2F6B3F]"
            knClassName="text-[11px] font-medium text-[#4A6852]"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowNotifs((v) => !v)}
          className="relative inline-flex items-center gap-2 rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs font-medium text-[#1B3B24] shadow-xs transition hover:border-[#2F6B3F]"
        >
          <Bell className="h-4 w-4 text-[#2F6B3F]" />
          <Bilingual en="Alerts" kn="ಸೂಚನೆಗಳು" inline />
          {unreadNotifs > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B84A39] px-1 text-[10px] font-bold text-white">
              {unreadNotifs}
            </span>
          )}
        </button>
      </div>

      {showNotifs && notifications.length > 0 && (
        <div className="animate-modal-pop mb-5 space-y-2 rounded-2xl border border-[#D8E2D7] bg-white p-4 shadow-xs">
          {notifications.slice(0, 4).map((n) => (
            <div
              key={n.id}
              className="flex items-start justify-between gap-3 rounded-xl bg-[#FAF8F2] px-3.5 py-2.5 text-xs"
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
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {bannerMsg && (
        <div className="animate-success-pop mb-5 flex items-start gap-3 rounded-2xl border border-[#BBD6BF] bg-[#EEF7EF] px-4 py-3.5 shadow-xs">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2F6B3F]" />
          <Bilingual
            en={bannerMsg.en}
            kn={bannerMsg.kn}
            enClassName="text-sm font-semibold text-[#1B3B24]"
            knClassName="text-xs text-[#2F6B3F]"
          />
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 rounded-xl border border-[#E6C5C0] bg-[#FDF3F1] px-4 py-3 text-xs text-[#8B382E]">
          {errorMsg}
        </div>
      )}

      {/* FARMER HOME SCREEN: Market Watch Top Alerts + 4 Bilingual Tiles */}
      {activeTab === 'home' && (
        <div className="space-y-6">
          {watchAlerts.length > 0 && (
            <section className="rounded-2xl border border-[#E4BFB8] bg-[#FDF5F3]/95 p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C85343] opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#9A3F32]" />
                  </span>
                  <Bilingual
                    en="BeleSiri Market Watch — Active Price Drop Alerts"
                    kn="ಬೆಳೆಸಿರಿ ಮಾರ್ಕೆಟ್ ವಾಚ್ — ಪ್ರಮುಖ ಬೆಲೆ ಕುಸಿತ ಎಚ್ಚರಿಕೆಗಳು"
                    enClassName="text-xs font-bold uppercase tracking-wide text-[#9A3F32]"
                    knClassName="text-[11px] font-medium text-[#8B382E]"
                  />
                </div>

                {onOpenMarketWatch && (
                  <button
                    type="button"
                    onClick={onOpenMarketWatch}
                    className="rounded-lg border border-[#D9ABA3] bg-white px-3 py-1 text-[11px] font-semibold text-[#8B382E] hover:bg-[#FAF0EE]"
                  >
                    View All Alerts ({watchAlerts.length})
                  </button>
                )}
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {watchAlerts.slice(0, 2).map((alert) => (
                  <div
                    key={alert.id}
                    className="flex flex-col justify-between rounded-xl border border-[#EAD0CA] bg-white p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1B3B24]">
                          {alert.commodity} · {alert.market_name}
                        </span>
                        <span className="rounded-md bg-[#9A3F32] px-2 py-0.5 text-[10px] font-bold text-white">
                          {alert.pct_change}%
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-[#4A5E4F]">
                        ₹{alert.previous_price_per_kg}/kg ({alert.previous_date}) →{' '}
                        <strong className="text-[#9A3F32]">
                          ₹{alert.latest_price_per_kg}/kg
                        </strong>{' '}
                        ({alert.latest_date})
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCropName(alert.commodity)
                          if (locations.includes(alert.district)) setLocationName(alert.district)
                          setActiveTab('find')
                        }}
                        className="text-[11px] font-semibold text-[#2F6B3F] underline"
                      >
                        Find Alternative Buyers →
                      </button>
                      {onOpenMarketIntelligence && (
                        <button
                          type="button"
                          onClick={() => onOpenMarketIntelligence(alert.commodity)}
                          className="text-[11px] font-medium text-[#5A6D5E] underline"
                        >
                          Price Graph
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-[#DCE5DA] bg-white/95 p-6 shadow-xs">
            <Bilingual
              en="Welcome to BeleSiri Farmer Desk"
              kn="ಬೆಳೆಸಿರಿ ರೈತ ವೇದಿಕೆಗೆ ಸ್ವಾಗತ"
              enClassName="fluid-h1 font-semibold text-[#1B3B24]"
              knClassName="mt-1 text-sm font-medium text-[#2F6B3F]"
            />
            <div className="mt-2.5">
              <Bilingual
                en="Register your harvest, compare net buyer returns after transport, and protect your income."
                kn="ನಿಮ್ಮ ಬೆಳೆಯನ್ನು ನೋಂದಾಯಿಸಿ, ಸಾರಿಗೆ ವೆಚ್ಚದ ನಂತರದ ನಿವ್ವಳ ಆದಾಯವನ್ನು ಹೋಲಿಸಿ ಮತ್ತು ಲಾಭ ಪಡೆಯಿರಿ."
                enClassName="fluid-body text-[#445749]"
                knClassName="text-xs text-[#5A7260]"
              />
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <button
              type="button"
              onClick={() => setActiveTab('add')}
              className="group flex items-center gap-4 rounded-2xl border border-[#D4E2D4] bg-white p-6 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2F6B3F] hover:shadow-md active:scale-[0.99]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EBF4EC] text-[#2F6B3F] transition group-hover:bg-[#2F6B3F] group-hover:text-white">
                <PlusCircle className="h-7 w-7" />
              </span>
              <Bilingual
                en="Add Your Produce"
                kn="ನಿಮ್ಮ ಬೆಳೆ ಸೇರಿಸಿ"
                enClassName="fluid-h2 font-semibold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#2F6B3F]"
              />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('find')}
              className="group flex items-center gap-4 rounded-2xl border border-[#D4E2D4] bg-white p-6 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2F6B3F] hover:shadow-md active:scale-[0.99]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EBF4EC] text-[#2F6B3F] transition group-hover:bg-[#2F6B3F] group-hover:text-white">
                <Search className="h-7 w-7" />
              </span>
              <Bilingual
                en="Find Best Buyers"
                kn="ಉತ್ತಮ ಖರೀದಿದಾರರನ್ನು ಹುಡುಕಿ"
                enClassName="fluid-h2 font-semibold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#2F6B3F]"
              />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('listings')}
              className="group flex items-center gap-4 rounded-2xl border border-[#DFD8C8] bg-white p-6 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2F6B3F] hover:shadow-md active:scale-[0.99]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#F4EFE4] text-[#4E633D] transition group-hover:bg-[#2F6B3F] group-hover:text-white">
                <ClipboardList className="h-7 w-7" />
              </span>
              <Bilingual
                en={`My Listings (${listings.length})`}
                kn={`ನನ್ನ ಬೆಳೆಗಳು (${listings.length})`}
                enClassName="fluid-h2 font-semibold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#4E633D]"
              />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('track')}
              className="group flex items-center gap-4 rounded-2xl border border-[#D4E2D4] bg-white p-6 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2F6B3F] hover:shadow-md active:scale-[0.99]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EBF4EC] text-[#2F6B3F] transition group-hover:bg-[#2F6B3F] group-hover:text-white">
                <Truck className="h-7 w-7" />
              </span>
              <Bilingual
                en="Track My Produce"
                kn="ನನ್ನ ಬೆಳೆ ಟ್ರ್ಯಾಕಿಂಗ್"
                enClassName="fluid-h2 font-semibold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#2F6B3F]"
              />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('hubs')}
              className="group flex items-center gap-4 rounded-2xl border border-[#D4E2D4] bg-white p-6 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2F6B3F] hover:shadow-md active:scale-[0.99]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EBF4EC] text-[#2F6B3F] transition group-hover:bg-[#2F6B3F] group-hover:text-white">
                <Warehouse className="h-7 w-7" />
              </span>
              <Bilingual
                en="BeleSiri Hubs & Map"
                kn="ಸಂಗ್ರಹಣಾ ಕೇಂದ್ರಗಳು ಮತ್ತು ನಕ್ಷೆ"
                enClassName="fluid-h2 font-semibold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#2F6B3F]"
              />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('earnings')}
              className="group flex items-center gap-4 rounded-2xl border border-[#DFD8C8] bg-white p-6 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2F6B3F] hover:shadow-md active:scale-[0.99]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#F4EFE4] text-[#4E633D] transition group-hover:bg-[#2F6B3F] group-hover:text-white">
                <IndianRupee className="h-7 w-7" />
              </span>
              <Bilingual
                en="My Earnings & UPI Payouts"
                kn="ನನ್ನ ಆದಾಯ ಮತ್ತು ಯುಪಿಐ ಪಾವತಿ"
                enClassName="fluid-h2 font-semibold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#4E633D]"
              />
            </button>
          </section>
        </div>
      )}

      {/* TAB 1: ADD PRODUCE */}
      {activeTab === 'add' && (
        <section className="animate-page-reveal space-y-5 rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
          <Bilingual
            en="Add Your Produce"
            kn="ನಿಮ್ಮ ಬೆಳೆ ಸೇರಿಸಿ"
            enClassName="fluid-h1 font-semibold text-[#1B3B24]"
            knClassName="text-xs font-medium text-[#2F6B3F]"
          />

          <CropVisionCard
            initialCropHint={cropName}
            onResultReady={(res, firstImg) => {
              if (res.recognition_id) setVisionRecId(res.recognition_id)
              if (res.detected_variety) setVisionVariety(res.detected_variety)
              if (firstImg) setPhotoDataUrl(firstImg)
              if (res.preliminary_grade) setGrade(res.preliminary_grade)
            }}
            onCropConfirmed={(confirmed, res) => {
              setCropName(confirmed)
              if (res.recognition_id) setVisionRecId(res.recognition_id)
              if (res.preliminary_grade) setGrade(res.preliminary_grade)
            }}
          />

          <form
            className="mt-5 space-y-5"
            onSubmit={(e) => {
              e.preventDefault()
              void submitProduce()
            }}
          >
            {/* Visual Crop Cards */}
            <div>
              <Bilingual
                en="Select Crop"
                kn="ಬೆಳೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ"
                enClassName="text-sm font-semibold text-[#1B3B24]"
                knClassName="text-[11px]"
              />
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {CROP_PRESETS.map((crop) => {
                  const Icon = crop.icon
                  const selected = cropName.toLowerCase() === crop.value.toLowerCase()
                  return (
                    <button
                      key={crop.value}
                      type="button"
                      onClick={() => setCropName(crop.value)}
                      className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                        selected
                          ? 'border-[#2F6B3F] bg-[#EEF6EE] shadow-xs'
                          : 'border-[#DDD5C3] bg-[#FAF8F2] hover:border-[#2F6B3F]/60'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          selected ? 'bg-[#2F6B3F] text-white' : 'bg-white text-[#2F6B3F]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <Bilingual
                        en={crop.en}
                        kn={crop.kn}
                        enClassName="text-xs font-semibold text-[#1B3B24]"
                        knClassName="text-[10px]"
                      />
                    </button>
                  )
                })}
              </div>
              <input
                type="text"
                required
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                placeholder="Or enter another crop name · ಅಥವಾ ಬೇರೆ ಬೆಳೆ ಹೆಸರು ಬರೆಯಿರಿ"
                className="mt-2.5 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block">
                  <Bilingual
                    en="Quantity (kg)"
                    kn="ಪ್ರಮಾಣ (ಕೆಜಿ)"
                    enClassName="text-xs font-semibold text-[#1B3B24]"
                    knClassName="text-[10px]"
                  />
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={quantityKg}
                  onChange={(e) => setQuantityKg(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2.5 text-sm font-semibold text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block">
                  <Bilingual
                    en="Expected Rate (₹/kg)"
                    kn="ನಿರೀಕ್ಷಿತ ದರ (₹/ಕೆಜಿ)"
                    enClassName="text-xs font-semibold text-[#2F6B3F]"
                    knClassName="text-[10px]"
                  />
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.5"
                  value={askingRate}
                  onChange={(e) => setAskingRate(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#9EC0A4] bg-[#F2F7F2] px-3.5 py-2.5 text-sm font-bold text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block">
                  <Bilingual
                    en="Quality Grade"
                    kn="ಗುಣಮಟ್ಟ / ದರ್ಜೆ"
                    enClassName="text-xs font-semibold text-[#1B3B24]"
                    knClassName="text-[10px]"
                  />
                </label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as Grade)}
                  className="mt-1.5 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2.5 text-xs font-medium text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                >
                  <option value="A">Grade A (Fresh · ತಾಜಾ)</option>
                  <option value="B">Grade B (Standard · ಸಾಮಾನ್ಯ)</option>
                  <option value="C">Grade C (Processing · ಸಂಸ್ಕರಣೆ)</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="block">
                  <Bilingual
                    en="Location / Hub"
                    kn="ಸ್ಥಳ / ಪಟ್ಟಣ"
                    enClassName="text-xs font-semibold text-[#1B3B24]"
                    knClassName="text-[10px]"
                  />
                </label>
                <select
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2.5 text-xs font-medium text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
                >
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block">
                  <Bilingual
                    en="Harvest Date"
                    kn="ಕಟಾವು ದಿನಾಂಕ"
                    enClassName="text-xs font-semibold text-[#1B3B24]"
                    knClassName="text-[10px]"
                  />
                </label>
                <input
                  type="date"
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2.5 text-xs text-[#1B3B24]"
                />
              </div>

              <div>
                <label className="block">
                  <Bilingual
                    en="Harvest Time"
                    kn="ಕಟಾವು ಸಮಯ"
                    enClassName="text-xs font-semibold text-[#1B3B24]"
                    knClassName="text-[10px]"
                  />
                </label>
                <input
                  type="time"
                  value={harvestTime}
                  onChange={(e) => setHarvestTime(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2.5 text-xs text-[#1B3B24]"
                />
              </div>

              <div>
                <label className="block">
                  <Bilingual
                    en="Hours Ago"
                    kn="ಗಂಟೆಗಳ ಹಿಂದೆ"
                    enClassName="text-xs font-semibold text-[#1B3B24]"
                    knClassName="text-[10px]"
                  />
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={hoursSinceHarvest}
                  onChange={(e) => setHoursSinceHarvest(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2.5 text-xs text-[#1B3B24]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block">
                  <Bilingual
                    en="Farmer Name"
                    kn="ರೈತರ ಹೆಸರು"
                    enClassName="text-xs font-semibold text-[#1B3B24]"
                    knClassName="text-[10px]"
                  />
                </label>
                <input
                  type="text"
                  required
                  value={farmerName}
                  onChange={(e) => setFarmerName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#1B3B24]"
                />
              </div>

              <div>
                <label className="block">
                  <Bilingual
                    en="Phone Number"
                    kn="ದೂರವಾಣಿ ಸಂಖ್ಯೆ"
                    enClassName="text-xs font-semibold text-[#1B3B24]"
                    knClassName="text-[10px]"
                  />
                </label>
                <input
                  type="tel"
                  required
                  value={farmerPhone}
                  onChange={(e) => setFarmerPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#1B3B24]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block">
                  <Bilingual
                    en="Village / Pickup Landmark"
                    kn="ಗ್ರಾಮ / ವಿಳಾಸ"
                    enClassName="text-xs font-semibold text-[#4A5E4F]"
                    knClassName="text-[10px]"
                  />
                </label>
                <input
                  type="text"
                  value={villageNote}
                  onChange={(e) => setVillageNote(e.target.value)}
                  placeholder="e.g. Nandi Cross"
                  className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2 text-xs text-[#1B3B24]"
                />
              </div>

              <div>
                <label className="block">
                  <Bilingual
                    en="Storage Conditions"
                    kn="ಸಂಗ್ರಹಣೆ ಸ್ಥಿತಿ"
                    enClassName="text-xs font-semibold text-[#4A5E4F]"
                    knClassName="text-[10px]"
                  />
                </label>
                <input
                  type="text"
                  value={storageNote}
                  onChange={(e) => setStorageNote(e.target.value)}
                  placeholder="e.g. Shade baskets"
                  className="mt-1 w-full rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3.5 py-2 text-xs text-[#1B3B24]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#C9C1AC] bg-[#FAF8F2] p-3.5">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#2F6B3F] bg-white px-4 py-2 text-xs font-semibold text-[#2F6B3F] transition hover:bg-[#F2F7F2]">
                <Camera className="h-4 w-4" />
                <Bilingual en="Upload Produce Photo" kn="ಬೆಳೆಯ ಫೋಟೋ ಸೇರಿಸಿ" inline />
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
                  alt="Uploaded produce"
                  className="h-12 w-12 rounded-xl border border-[#D4CCB8] object-cover"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full flex-col items-center rounded-xl bg-[#2F6B3F] px-6 py-3 text-white shadow-xs transition hover:bg-[#235230] active:scale-[0.99] disabled:opacity-60"
            >
              <Bilingual
                en={submitting ? 'Saving Produce...' : 'Save Produce & Find Best Buyers'}
                kn={
                  submitting
                    ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...'
                    : 'ಬೆಳೆ ಉಳಿಸಿ ಮತ್ತು ಉತ್ತಮ ಖರೀದಿದಾರರನ್ನು ಹುಡುಕಿ'
                }
                enClassName="text-sm font-semibold text-white"
                knClassName="text-[11px] text-white/85"
              />
            </button>
          </form>
        </section>
      )}

      {/* TAB 2: FIND BUYERS */}
      {activeTab === 'find' && (
        <div className="animate-page-reveal space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5DA] bg-white p-5 shadow-xs">
            <div>
              <Bilingual
                en="Find Best Buyers & Net Return"
                kn="ಉತ್ತಮ ಖರೀದಿದಾರರು ಮತ್ತು ನಿವ್ವಳ ಆದಾಯ"
                enClassName="fluid-h1 font-semibold text-[#1B3B24]"
                knClassName="text-xs font-medium text-[#2F6B3F]"
              />
              <p className="mt-1 text-xs text-[#5A6D5E]">
                {quantityKg} kg · {cropName} · Grade {grade} · {locationName}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CROP_PRESETS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => {
                    setCropName(c.value)
                    setRejectedBuyerIds([])
                    setExtraDelayHours(0)
                    void runBuyerMatch(
                      c.value,
                      locationName,
                      Number(quantityKg) || 500,
                      grade,
                      Number(hoursSinceHarvest) || 3,
                      [],
                      0
                    )
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    cropName.toLowerCase().includes(c.value.toLowerCase())
                      ? 'border-[#2F6B3F] bg-[#2F6B3F] text-white'
                      : 'border-[#D4CCB8] bg-[#FAF8F2] text-[#1B3B24]'
                  }`}
                >
                  {c.en} · {c.kn}
                </button>
              ))}
            </div>
          </div>

          {/* Market Price Intelligence */}
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-5 shadow-xs">
            <Bilingual
              en="Market Price Intelligence"
              kn="ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಮಾಹಿತಿ"
              enClassName="text-base font-semibold text-[#1B3B24]"
              knClassName="text-xs"
            />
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
                          {mp.price_date} · Source: {mp.source}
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
                        {mp.price_change_pct}%
                      </span>
                    </div>

                    <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-lg bg-white p-2 text-center">
                      <div>
                        <div className="text-[10px] text-[#66756A]">Min · ಕನಿಷ್ಠ</div>
                        <div className="font-semibold text-[#1B3B24]">₹{mp.min_price_per_kg}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#66756A]">Modal · ಮಾದರಿ</div>
                        <div className="font-bold text-[#2F6B3F]">₹{mp.modal_price_per_kg}/kg</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#66756A]">Max · ಗರಿಷ್ಠ</div>
                        <div className="font-semibold text-[#1B3B24]">₹{mp.max_price_per_kg}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {marketHubs.some((h) => h.risk_level === 'CRASH_ALERT') && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#E6BFB8] bg-[#FDF5F3] p-3 text-xs text-[#8B382E]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div>{marketHubs.find((h) => h.risk_level === 'CRASH_ALERT')?.advisory}</div>
                  <div className="font-kannada mt-0.5 text-[11px]">
                    ಸ್ಥಳೀಯ ಮಾರುಕಟ್ಟೆ ದರ ಸಾಗಣೆ ವೆಚ್ಚಕ್ಕಿಂತ ಕಡಿಮೆಯಿದೆ. ಪರ್ಯಾಯ ಖರೀದಿದಾರರನ್ನು ಪರಿಶೀಲಿಸಿ.
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Ranked Buyers with Net Return Optimization */}
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Bilingual
                en="Recommended Buyers (Ranked by Net Return)"
                kn="ನಿವ್ವಳ ಆದಾಯದ ಆಧಾರದಲ್ಲಿ ಶಿಫಾರಸು ಮಾಡಿದ ಖರೀದಿದಾರರು"
                enClassName="text-base font-semibold text-[#1B3B24]"
                knClassName="text-xs"
              />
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-1.5 text-xs font-semibold text-[#1B3B24]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <Bilingual en="Reset" kn="ಮರುಹೊಂದಿಸಿ" inline />
                </button>
              )}
            </div>

            {findingBuyers ? (
              <div className="mt-4 h-36 animate-pulse rounded-xl bg-[#F2EDE3]" />
            ) : optimizeResult?.ranked_alternatives.length ? (
              <div className="mt-4 space-y-3">
                {optimizeResult.ranked_alternatives.slice(0, 3).map((buyer, idx) => (
                  <div
                    key={buyer.buyer_id}
                    className={`rounded-2xl border p-4 transition-all duration-200 hover:shadow-sm ${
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
                            #{idx + 1} {idx === 0 ? 'Best Match · ಉತ್ತಮ ಆಯ್ಕೆ' : 'Backup · ಪರ್ಯಾಯ'}
                          </span>
                          <span className="rounded-md border border-[#D4CCB8] bg-white px-2 py-0.5 text-[10px] text-[#5A6D5E]">
                            {buyer.is_demo ? 'Sample Buyer · ಮಾದರಿ' : 'Registered Buyer'}
                          </span>
                        </div>
                        <h4 className="mt-1.5 text-base font-semibold text-[#1B3B24]">
                          {buyer.buyer_name}
                        </h4>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#4A5E4F]">
                          <Truck className="h-3.5 w-3.5 text-[#2F6B3F]" />
                          {buyer.buyer_type} · {buyer.hub_name} ({buyer.distance_km} km,{' '}
                          {buyer.transit_hours}h) · Needs {buyer.allocated_kg} kg (Cap{' '}
                          {buyer.available_capacity_kg} kg) · {buyer.phone}
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="text-xl font-bold text-[#2F6B3F]">
                          <CountUpNumber value={buyer.total_net_return} prefix="₹" />
                        </div>
                        <div className="text-xs font-medium text-[#4A5E4F]">
                          Est. Net ₹{buyer.breakdown.net_return_per_kg}/kg
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-white/90 p-2.5 text-xs sm:grid-cols-4">
                      <div>
                        <div className="text-[10px] text-[#66756A]">Offered · ದರ</div>
                        <div className="font-semibold text-[#1B3B24]">
                          ₹{buyer.breakdown.gross_offer_per_kg}/kg
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#66756A]">Transport · ಸಾರಿಗೆ</div>
                        <div className="font-semibold text-[#9C453B]">
                          -₹{buyer.breakdown.transport_total}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#66756A]">Handling &amp; Comm.</div>
                        <div className="font-semibold text-[#9C453B]">
                          -₹
                          {(buyer.breakdown.handling_total + buyer.breakdown.commission_total).toFixed(
                            0
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#66756A]">Net Return · ನಿವ್ವಳ</div>
                        <div className="font-bold text-[#2F6B3F]">
                          ₹{buyer.total_net_return.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 text-[11px] text-[#4A5E4F]">
                      <strong className="text-[#1B3B24]">Why recommended · ಕಾರಣ:</strong>{' '}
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
                          className="rounded-xl border border-[#C9857B] bg-white px-4 py-2 text-xs font-semibold text-[#8B382E] transition hover:bg-[#FDF3F1] active:scale-[0.98]"
                        >
                          <Bilingual
                            en="Simulate Buyer #1 Rejection -> Find Alternative"
                            kn="ಮೊದಲ ಖರೀದಿದಾರರು ನಿರಾಕರಿಸಿದರೆ -> ಪರ್ಯಾಯ ಖರೀದಿದಾರರನ್ನು ನೋಡಿ"
                            inline
                          />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#5A6D5E]">
                No buyers available under current exclusions. Reset to evaluate again. · ಪ್ರಸ್ತುತ ಆಯ್ಕೆಗಳಲ್ಲಿ ಖರೀದಿದಾರರು ಲಭ್ಯವಿಲ್ಲ.
              </p>
            )}

            <p className="mt-4 text-[11px] text-[#5A6D5E]">
              Estimated net returns are rule-based calculations; transactions are confirmed only after buyer acceptance. · ಅಂದಾಜು ನಿವ್ವಳ ಆದಾಯ ಮಾತ್ರ — ಖರೀದಿದಾರರು ಒಪ್ಪಿಕೊಂಡ ನಂತರವೇ ಮಾರಾಟ ಖಚಿತವಾಗುತ್ತದೆ.
            </p>
          </section>
        </div>
      )}

      {/* TAB 3: MY LISTINGS (Active, Matched, Pending Offers, Sold, Expired/Unmatched) */}
      {activeTab === 'listings' && (
        <div className="animate-page-reveal space-y-5">
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
            <Bilingual
              en="My Produce Listings"
              kn="ನನ್ನ ಬೆಳೆ ಪಟ್ಟಿಗಳು"
              enClassName="fluid-h1 font-semibold text-[#1B3B24]"
              knClassName="text-xs font-medium text-[#2F6B3F]"
            />

            {/* Status Category Filters */}
            <div className="mt-4 flex flex-wrap gap-2">
              {(
                [
                  ['all', 'All', 'ಎಲ್ಲಾ'],
                  ['active', 'Active', 'ಸಕ್ರಿಯ'],
                  ['matched', 'Matched', 'ಹೊಂದಾಣಿಕೆ'],
                  ['pending_offers', `Pending Offers (${pendingOffers.length})`, `ಬಾಕಿ ಪ್ರಸ್ತಾವನೆ (${pendingOffers.length})`],
                  ['sold', 'Sold', 'ಮಾರಾಟವಾಗಿದೆ'],
                  ['expired', 'Unmatched / Aging', 'ಹೊಂದಾಣಿಕೆಯಾಗದ'],
                ] as const
              ).map(([key, en, kn]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setListingFilter(key)}
                  className={`rounded-xl border px-3 py-1.5 text-left text-xs transition ${
                    listingFilter === key
                      ? 'border-[#2F6B3F] bg-[#2F6B3F] text-white'
                      : 'border-[#D4CCB8] bg-[#FAF8F2] text-[#1B3B24]'
                  }`}
                >
                  <Bilingual
                    en={en}
                    kn={kn}
                    inline
                    knClassName={listingFilter === key ? 'text-white/85' : 'text-[#5A6D5E]'}
                  />
                </button>
              ))}
            </div>

            {listingFilter === 'pending_offers' ? (
              <div className="mt-4 space-y-3">
                {pendingOffers.length === 0 ? (
                  <p className="text-xs text-[#5A6D5E]">
                    No pending buyer offers right now. · ಪ್ರಸ್ತುತ ಬಾಕಿ ಪ್ರಸ್ತಾವನೆಗಳಿಲ್ಲ.
                  </p>
                ) : (
                  pendingOffers.map((offer) => (
                    <div
                      key={offer.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] p-4 text-xs"
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#1B3B24]">
                          {offer.buyer_name} ({offer.buyer_location})
                        </div>
                        <div className="text-[#4A5E4F]">
                          {offer.crop_name} · {offer.quantity_kg} kg @ ₹{offer.offered_price_per_kg}/kg
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleOfferDecision(offer.id, 'ACCEPTED')}
                          className="rounded-lg bg-[#2F6B3F] px-3.5 py-2 font-semibold text-white"
                        >
                          Accept · ಒಪ್ಪಿಕೊಳ್ಳಿ
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOfferDecision(offer.id, 'DECLINED')}
                          className="rounded-lg border border-[#D4CCB8] bg-white px-3.5 py-2 font-medium text-[#8B382E]"
                        >
                          Decline · ತಿರಸ್ಕರಿಸಿ
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {categorizedListings.map((item) => {
                  const hasMatch = matchedListingIds.has(item.id)
                  const hasOffer = pendingOfferListingIds.has(item.id)
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] p-4 transition hover:border-[#2F6B3F]/50"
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-[#1B3B24]">
                              {item.crop_name}
                            </span>
                            <span className="rounded-md bg-[#E8F1E9] px-2 py-0.5 text-[10px] font-semibold text-[#2F6B3F]">
                              Grade {item.grade}
                            </span>
                            {item.tracking_id && (
                              <span className="rounded-md border border-[#D4CCB8] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1B3B24]">
                                {item.tracking_id}
                              </span>
                            )}
                            {hasMatch && (
                              <span className="rounded-md bg-[#E3F0E5] px-2 py-0.5 text-[10px] font-semibold text-[#1B3B24]">
                                Matched · ಹೊಂದಾಣಿಕೆ
                              </span>
                            )}
                            {hasOffer && (
                              <span className="rounded-md bg-[#F9F0DC] px-2 py-0.5 text-[10px] font-semibold text-[#7A5B1F]">
                                Offer Received
                              </span>
                            )}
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
                          onClick={() => {
                            setTrackTargetId(item.tracking_id || item.id)
                            setActiveTab('track')
                          }}
                          className="rounded-lg border border-[#2F6B3F] bg-white px-3 py-1.5 text-xs font-semibold text-[#2F6B3F]"
                        >
                          Track · ಟ್ರ್ಯಾಕ್
                        </button>
                        <button
                          type="button"
                          onClick={() => setFreshnessModalListingId(item.id)}
                          className="rounded-lg border border-[#2F6B3F] bg-[#EEF6EE] px-3 py-1.5 text-xs font-semibold text-[#1F6E43]"
                        >
                          Freshness · ತಾಜಾತನ
                        </button>
                        <button
                          type="button"
                          onClick={() => setQualityModalListingId(item.id)}
                          className="rounded-lg border border-[#D4CCB8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1B3B24]"
                        >
                          Quality · ಗುಣಮಟ್ಟ
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCropName(item.normalized_commodity || item.crop_name)
                            setLocationName(item.location_name)
                            setQuantityKg(String(item.quantity_kg))
                            setGrade(item.grade)
                            setActiveTab('find')
                          }}
                          className="rounded-lg border border-[#2F6B3F] bg-[#F4F8F4] px-3 py-1.5 text-xs font-semibold text-[#2F6B3F]"
                        >
                          Find Buyers · ಖರೀದಿದಾರರು
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleListingToggle(item)}
                          className="rounded-lg border border-[#D4CCB8] bg-white px-3 py-1.5 text-xs font-medium text-[#1B3B24]"
                        >
                          {item.status === 'AVAILABLE' ? 'Mark Sold · ಮಾರಾಟ' : 'Relist · ಮರುಪಟ್ಟಿ'}
                        </button>
                        {!item.is_demo && (
                          <button
                            type="button"
                            onClick={() => void handleListingDelete(item.id)}
                            aria-label="Remove listing"
                            className="rounded-lg border border-[#E6C5C0] bg-white p-2 text-[#8B382E]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {offers.length > 0 && listingFilter !== 'pending_offers' && (
            <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
              <Bilingual
                en={`Buyer Offers (${offers.length})`}
                kn={`ಖರೀದಿದಾರರ ಪ್ರಸ್ತಾವನೆಗಳು (${offers.length})`}
                enClassName="text-base font-semibold text-[#1B3B24]"
                knClassName="text-xs"
              />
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
                      <div className="text-[#4A5E4F]">
                        {offer.crop_name} · {offer.quantity_kg} kg @ ₹{offer.offered_price_per_kg}/kg
                        {offer.pickup_note ? ` · ${offer.pickup_note}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md border border-[#D4CCB8] bg-white px-2.5 py-1 text-[11px] font-semibold">
                        {offer.status}
                      </span>
                      {offer.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleOfferDecision(offer.id, 'ACCEPTED')}
                            className="rounded-lg bg-[#2F6B3F] px-3 py-1.5 font-semibold text-white"
                          >
                            Accept · ಒಪ್ಪಿ
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleOfferDecision(offer.id, 'DECLINED')}
                            className="rounded-lg border border-[#D4CCB8] bg-white px-3 py-1.5 font-medium text-[#8B382E]"
                          >
                            Decline
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 4: MY EARNINGS */}
      {activeTab === 'earnings' && (
        <div className="animate-page-reveal space-y-5">
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
            <Bilingual
              en="My Earnings & Wastage Savings"
              kn="ನನ್ನ ಆದಾಯ ಮತ್ತು ವ್ಯರ್ಥ ಉಳಿತಾಯ"
              enClassName="fluid-h1 font-semibold text-[#1B3B24]"
              knClassName="text-xs font-medium text-[#2F6B3F]"
            />

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#D4E2D4] bg-[#F4F8F4] p-4">
                <Bilingual
                  en="Total Completed Earnings"
                  kn="ಒಟ್ಟು ಪೂರ್ಣಗೊಂಡ ಆದಾಯ"
                  enClassName="text-xs font-semibold text-[#4A5E4F]"
                  knClassName="text-[10px]"
                />
                <div className="mt-2 text-2xl font-bold text-[#1B3B24]">
                  <CountUpNumber value={totalEarningsInr} prefix="₹" />
                </div>
              </div>

              <div className="rounded-2xl border border-[#D4E2D4] bg-[#F4F8F4] p-4">
                <Bilingual
                  en="Produce Sold"
                  kn="ಮಾರಾಟವಾದ ಬೆಳೆ ಪ್ರಮಾಣ"
                  enClassName="text-xs font-semibold text-[#4A5E4F]"
                  knClassName="text-[10px]"
                />
                <div className="mt-2 text-2xl font-bold text-[#2F6B3F]">
                  <CountUpNumber value={produceSoldKg} suffix=" kg" />
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5DEC9] bg-[#FAF8F2] p-4">
                <Bilingual
                  en="Pending Payments (Confirmed Orders)"
                  kn="ಬಾಕಿ ಪಾವತಿಗಳು (ಖಚಿತವಾದ ಆರ್ಡರ್‌ಗಳು)"
                  enClassName="text-xs font-semibold text-[#4A5E4F]"
                  knClassName="text-[10px]"
                />
                <div className="mt-2 text-2xl font-bold text-[#1B3B24]">
                  <CountUpNumber value={pendingPaymentsInr} prefix="₹" />
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5DEC9] bg-[#FAF8F2] p-4">
                <Bilingual
                  en="Estimated Savings from Reduced Wastage (Sample)"
                  kn="ವ್ಯರ್ಥ ತಡೆದ ಅಂದಾಜು ಉಳಿತಾಯ (ಮಾದರಿ)"
                  enClassName="text-xs font-semibold text-[#4A5E4F]"
                  knClassName="text-[10px]"
                />
                <div className="mt-2 text-2xl font-bold text-[#2F6B3F]">
                  <CountUpNumber value={impact ? impact.total_avoided_loss_inr : 0} prefix="₹" />
                </div>
              </div>
            </div>
          </section>

          {orders.length > 0 && (
            <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
              <Bilingual
                en={`Confirmed Orders (${orders.length})`}
                kn={`ಖಚಿತವಾದ ಆರ್ಡರ್‌ಗಳು (${orders.length})`}
                enClassName="text-base font-semibold text-[#1B3B24]"
                knClassName="text-xs"
              />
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

          {payments.length > 0 && (
            <section className="rounded-2xl border border-[#DCE5DA] bg-white p-6 shadow-xs">
              <Bilingual
                en={`UPI Payouts & Deductions Ledger (${payments.length})`}
                kn={`ಯುಪಿಐ ಪಾವತಿ ಮತ್ತು ನಿವ್ವಳ ಆದಾಯ ಲೆಕ್ಕ (${payments.length})`}
                enClassName="text-base font-semibold text-[#1B3B24]"
                knClassName="text-xs"
              />
              <div className="mt-3 space-y-2.5">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#1B3B24]">
                        {p.payment_ref} · Order #{p.order_id} ({p.buyer_name})
                      </div>
                      <div className="text-[#5A6D5E]">
                        Gross ₹{p.gross_amount_inr.toFixed(2)} − Deductions ₹
                        {(p.transport_fee_inr + p.handling_fee_inr + p.commission_inr).toFixed(2)} ={' '}
                        <strong className="text-[#1F6E43]">
                          Net Farmer Payout ₹{p.net_farmer_payout_inr.toFixed(2)}
                        </strong>
                      </div>
                    </div>
                    <span
                      className={`rounded-md px-2.5 py-1 font-semibold ${
                        p.status === 'PAID'
                          ? 'bg-[#E8F4EC] text-[#1F6E43]'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {p.status} · {p.gateway_mode}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 5: TRACK MY PRODUCE (13-STAGE TIMELINE) */}
      {activeTab === 'track' && (
        <TrackProduceTimeline
          listings={listings}
          initialIdentifier={trackTargetId}
          role="farmer"
          actorName={farmerName || 'Farmer'}
          onOpenQualityReport={(id) => setQualityModalListingId(id)}
        />
      )}

      {/* TAB 6: BELESIRI HUBS & ROUTE MAP */}
      {activeTab === 'hubs' && (
        <HubsAndMap
          role="farmer"
          listings={listings}
          defaultOrigin={locationName}
          defaultCommodity={cropName}
          defaultQty={Number(quantityKg) || 300}
          onBookingCreated={() => void refreshAll()}
        />
      )}

      <QualityReportModal
        listingId={qualityModalListingId}
        role="farmer"
        onClose={() => setQualityModalListingId(null)}
        onDecisionSaved={() => void refreshAll()}
      />

      {freshnessModalListingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B3B24]/45 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto">
            <FreshnessMonitorPanel
              listingId={freshnessModalListingId}
              role="farmer"
              actorName={farmerName || 'Farmer'}
              onClose={() => setFreshnessModalListingId(null)}
              onUpdated={() => void refreshAll()}
            />
          </div>
        </div>
      )}

      <VoiceAssistant onApplyDraft={handleVoiceDraft} />
    </main>
    </div>
  )
}
