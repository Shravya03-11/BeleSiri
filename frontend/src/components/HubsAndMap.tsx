import L from 'leaflet'
import { useEffect, useRef, useState } from 'react'
import {
  CalendarCheck,
  MapPin,
  Navigation,
  Phone,
  Radio,
  Snowflake,
  Truck,
  Warehouse,
} from 'lucide-react'
import {
  api,
  type CollectionHub,
  type FarmerListing,
  type HubStatus,
  type NearbyHubResponse,
  type PortalRole,
  type ShipmentLocationRecord,
} from '../api/client'
import { Bilingual } from './Bilingual'

const HUB_COLORS: Record<HubStatus, string> = {
  AVAILABLE: '#1F6E43',
  HIGH_CAPACITY: '#B76A08',
  NEARLY_FULL: '#C2410C',
  UNAVAILABLE: '#6B7280',
}

const HUB_STATUS_LABELS: Record<HubStatus, { en: string; kn: string }> = {
  AVAILABLE: { en: 'Available', kn: 'ಲಭ್ಯವಿದೆ' },
  HIGH_CAPACITY: { en: 'High Capacity', kn: 'ಹೆಚ್ಚು ಭರ್ತಿ' },
  NEARLY_FULL: { en: 'Nearly Full', kn: 'ಬಹುತೇಕ ಪೂರ್ಣ' },
  UNAVAILABLE: { en: 'Unavailable', kn: 'ಲಭ್ಯವಿಲ್ಲ' },
}

const DESTINATION_COORDS: Record<string, [number, number]> = {
  Bengaluru: [12.9716, 77.5946],
  Chikkaballapur: [13.4355, 77.7315],
  Devanahalli: [13.2466, 77.7116],
  Doddaballapur: [13.2927, 77.5432],
  Kolar: [13.1362, 78.1291],
  Hoskote: [13.0706, 77.7981],
}

interface HubsAndMapProps {
  role: PortalRole
  listings: FarmerListing[]
  activeListingId?: number | null
  defaultOrigin?: string
  defaultCommodity?: string
  defaultQty?: number
  onBookingCreated?: () => void
}

export function HubsAndMap({
  role,
  listings,
  activeListingId,
  defaultOrigin = 'Chikkaballapur',
  defaultCommodity = 'Tomato',
  defaultQty = 300,
  onBookingCreated,
}: HubsAndMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const layerGroupRef = useRef<L.LayerGroup | null>(null)

  const [hubs, setHubs] = useState<CollectionHub[]>([])
  const [nearby, setNearby] = useState<NearbyHubResponse | null>(null)
  const [shipment, setShipment] = useState<ShipmentLocationRecord | null>(null)
  const [originLocation, setOriginLocation] = useState(defaultOrigin)
  const [commodity, setCommodity] = useState(defaultCommodity)
  const [quantityKg, setQuantityKg] = useState(defaultQty)
  const [selectedListingId, setSelectedListingId] = useState<number>(
    activeListingId || listings[0]?.id || 0
  )
  const [scheduledSlot, setScheduledSlot] = useState('Today 04:00 PM - 06:00 PM')
  const [bookingMsg, setBookingMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [loadingRec, setLoadingRec] = useState(false)

  const activeListing =
    listings.find((l) => l.id === selectedListingId) ?? listings[0] ?? null

  const loadHubsAndRec = async (loc = originLocation, comm = commodity, qty = quantityKg) => {
    setLoadingRec(true)
    setErrorMsg(null)
    try {
      const [allHubs, rec] = await Promise.all([
        api.getHubs(),
        api.getNearbyHubs(loc, comm, Math.max(qty, 1)),
      ])
      setHubs(allHubs)
      setNearby(rec)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load collection hubs')
    } finally {
      setLoadingRec(false)
    }
  }

  useEffect(() => {
    void loadHubsAndRec()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!selectedListingId && listings.length > 0) {
      setSelectedListingId(listings[0].id)
    }
  }, [listings, selectedListingId])

  useEffect(() => {
    if (!activeListing) return
    api
      .getShipmentLocation(activeListing.id)
      .then(setShipment)
      .catch(() => setShipment(null))
  }, [activeListing?.id])

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return

    const map = L.map(mapContainerRef.current, {
      center: [13.22, 77.74],
      zoom: 9,
      scrollWheelZoom: false,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map)

    const layerGroup = L.layerGroup().addTo(map)
    mapInstanceRef.current = map
    layerGroupRef.current = layerGroup

    return () => {
      map.remove()
      mapInstanceRef.current = null
      layerGroupRef.current = null
    }
  }, [])

  // Render hubs, origin, shipment marker & route polyline on state change
  useEffect(() => {
    const map = mapInstanceRef.current
    const group = layerGroupRef.current
    if (!map || !group) return

    group.clearLayers()
    const points: [number, number][] = []

    // Hub markers
    hubs.forEach((hub) => {
      const color = HUB_COLORS[hub.status] ?? '#1F6E43'
      const marker = L.circleMarker([hub.lat, hub.lng], {
        radius: 9,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.92,
      })
      marker.bindPopup(
        `<div style="font-family: Inter, sans-serif; min-width: 190px;">
          <strong style="color:#1B3B24">${hub.name}</strong><br/>
          <span style="font-size:11px; color:#46634D">${hub.hub_code} · ${hub.district}</span><br/>
          <span style="font-size:11px;">Status: <strong>${hub.status}</strong></span><br/>
          <span style="font-size:11px;">Open Capacity: <strong>${Math.round(hub.available_capacity_kg)} kg</strong> / ${Math.round(hub.daily_capacity_kg)} kg</span><br/>
          <span style="font-size:11px;">Cold Storage: ${hub.has_cold_storage ? 'Yes' : 'Ambient'}</span>
        </div>`
      )
      marker.addTo(group)
      points.push([hub.lat, hub.lng])
    })

    // Farmer Origin -> Assigned Hub -> Bengaluru Buyer route
    if (activeListing) {
      const originPt: [number, number] = [activeListing.lat, activeListing.lng]
      const assignedHub =
        hubs.find((h) => h.id === activeListing.assigned_hub_id) ??
        nearby?.recommended ??
        hubs[0]
      const buyerPt = DESTINATION_COORDS.Bengaluru

      L.circleMarker(originPt, {
        radius: 7,
        color: '#1B3B24',
        weight: 2,
        fillColor: '#D99B26',
        fillOpacity: 1,
      })
        .bindPopup(`<strong>Farmer Origin</strong><br/>${activeListing.farmer_name} (${activeListing.location_name})`)
        .addTo(group)

      const routeCoords: [number, number][] = [originPt]
      if (assignedHub) routeCoords.push([assignedHub.lat, assignedHub.lng])
      routeCoords.push(buyerPt)

      L.polyline(routeCoords, {
        color: '#2F6B3F',
        weight: 3,
        dashArray: '6 6',
        opacity: 0.85,
      }).addTo(group)

      L.circleMarker(buyerPt, {
        radius: 7,
        color: '#ffffff',
        weight: 2,
        fillColor: '#1E40AF',
        fillOpacity: 0.9,
      })
        .bindPopup('<strong>Buyer Market Hub</strong><br/>Bengaluru Retail / APMC Corridor')
        .addTo(group)

      if (shipment) {
        L.circleMarker([shipment.lat, shipment.lng], {
          radius: 10,
          color: '#1B3B24',
          weight: 2.5,
          fillColor: shipment.mode === 'GPS_LIVE' ? '#16A34A' : '#0284C7',
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<strong>Consignment ${shipment.tracking_id}</strong><br/>${shipment.location_label}<br/>Mode: ${shipment.mode} · ETA ${shipment.eta_minutes} min`
          )
          .addTo(group)
      }
    }

    if (points.length > 0) {
      map.fitBounds(points, { padding: [26, 26], maxZoom: 10 })
    }
  }, [hubs, activeListing, nearby, shipment])

  const handleBookSlot = async (hub: CollectionHub) => {
    if (!activeListing) {
      setErrorMsg('Please select or create a farmer produce listing first.')
      return
    }
    setBookingMsg(null)
    setErrorMsg(null)
    try {
      const bookedRole = role === 'hub_operator' ? 'hub_operator' : 'farmer'
      const res = await api.createHubBooking(
        {
          hub_id: hub.id,
          listing_id: activeListing.id,
          farmer_name: activeListing.farmer_name,
          commodity: activeListing.crop_name,
          quantity_kg: activeListing.quantity_kg,
          scheduled_slot: scheduledSlot,
        },
        bookedRole
      )
      setBookingMsg(
        `Slot booked (${res.booking_code}) at ${res.hub_name} for ${res.scheduled_slot}.`
      )
      await loadHubsAndRec()
      onBookingCreated?.()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to book collection slot')
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Intelligent Hub Recommender + Live Corridor Map */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA] p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2">
            <Warehouse className="h-5 w-5 text-[#2F6B3F]" />
            <Bilingual
              en="BeleSiri Smart Hub Finder"
              kn="ಬೆಳೆಸಿರಿ ಹತ್ತಿರದ ಸಂಗ್ರಹಣಾ ಕೇಂದ್ರ ಹುಡುಕಾಟ"
              enClassName="text-base font-bold text-[#1B3B24]"
              knClassName="text-xs font-medium text-[#2F6B3F]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[11px] font-semibold text-[#46634D]">Origin / ಸ್ಥಳ</label>
              <select
                value={originLocation}
                onChange={(e) => setOriginLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-white px-2 py-1.5 text-xs text-[#1B3B24]"
              >
                {Object.keys(DESTINATION_COORDS).map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#46634D]">Crop / ಬೆಳೆ</label>
              <input
                type="text"
                value={commodity}
                onChange={(e) => setCommodity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-white px-2 py-1.5 text-xs text-[#1B3B24]"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#46634D]">Qty (kg)</label>
              <input
                type="number"
                min={1}
                value={quantityKg}
                onChange={(e) => setQuantityKg(Number(e.target.value) || 100)}
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-white px-2 py-1.5 text-xs text-[#1B3B24]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedListingId}
              onChange={(e) => setSelectedListingId(Number(e.target.value))}
              className="min-w-[180px] flex-1 rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1.5 text-xs text-[#1B3B24]"
            >
              {listings.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.tracking_id || `#${l.id}`} · {l.crop_name} ({l.quantity_kg} kg)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadHubsAndRec()}
              disabled={loadingRec}
              className="rounded-xl bg-[#2F6B3F] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#235230]"
            >
              {loadingRec ? 'Finding...' : 'Recommend Hub'}
            </button>
          </div>

          {bookingMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              {bookingMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {nearby?.recommended && (
            <div className="rounded-xl border-2 border-[#2F6B3F] bg-[#F2F8F3] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-[#2F6B3F] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    Recommended Best Hub · ಅತ್ಯುತ್ತಮ ಕೇಂದ್ರ
                  </span>
                  <h4 className="mt-1.5 text-sm font-bold text-[#1B3B24]">
                    {nearby.recommended.name}
                  </h4>
                  <p className="text-[11px] text-[#46634D]">
                    {nearby.recommended.hub_code} · {nearby.recommended.operating_hours}
                  </p>
                </div>
                {nearby.recommended.has_cold_storage && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                    <Snowflake className="h-3 w-3" />
                    Cold Storage
                  </span>
                )}
              </div>

              <ul className="mt-2.5 space-y-1 text-xs text-[#26472E]">
                {(nearby.recommended.reasons ?? []).map((r) => (
                  <li key={r}>• {r}</li>
                ))}
              </ul>

              {(role === 'farmer' || role === 'hub_operator') && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#D3E3D6] pt-3">
                  <select
                    value={scheduledSlot}
                    onChange={(e) => setScheduledSlot(e.target.value)}
                    className="flex-1 rounded-lg border border-[#C6D8C9] bg-white px-2 py-1.5 text-xs text-[#1B3B24]"
                  >
                    <option>Today 04:00 PM - 06:00 PM</option>
                    <option>Tomorrow 07:00 AM - 09:00 AM</option>
                    <option>Tomorrow 10:00 AM - 12:00 PM</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleBookSlot(nearby.recommended!)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F6B3F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#235230]"
                  >
                    <CalendarCheck className="h-3.5 w-3.5" />
                    <Bilingual en="Book Collection Slot" kn="ಸಮಯ ಕಾಯ್ದಿರಿಸಿ" inline knClassName="text-white/85" />
                  </button>
                </div>
              )}
            </div>
          )}

          {nearby && nearby.unavailable_or_skipped.length > 0 && (
            <div className="rounded-xl border border-[#E3DCC9] bg-[#FAF8F2] p-3">
              <p className="text-[11px] font-bold text-[#6A7F6E]">
                Skipped / Full Hubs · ಲಭ್ಯವಿಲ್ಲದ ಕೇಂದ್ರಗಳು:
              </p>
              <ul className="mt-1 space-y-1 text-[11px] text-[#5B6F5F]">
                {nearby.unavailable_or_skipped.map((s) => (
                  <li key={s.hub_id}>
                    • <span className="font-semibold">{s.hub_name}:</span> {s.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* OpenStreetMap Leaflet Map + Shipment Mode Strip */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#E3DCC9] bg-[#FFFEFA]/95 p-4 shadow-sm lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <Bilingual
                en="Karnataka Hub & Consignment Route Map (OpenStreetMap)"
                kn="ಕರ್ನಾಟಕ ಸಂಗ್ರಹಣಾ ಕೇಂದ್ರ ಮತ್ತು ಸಾಗಣೆ ನಕ್ಷೆ"
                enClassName="text-sm font-bold text-[#1B3B24]"
                knClassName="text-[11px] font-medium text-[#2F6B3F]"
              />
            </div>
            {shipment ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  shipment.mode === 'GPS_LIVE'
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-sky-50 text-sky-800'
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                {shipment.mode === 'GPS_LIVE'
                  ? `GPS Live · ETA ${shipment.eta_minutes} min`
                  : `Manual Milestone · ${shipment.location_label}`}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F2] px-2.5 py-1 text-[11px] text-[#46634D]">
                <Navigation className="h-3 w-3" />
                Route Preview · ಮಾರ್ಗ ಮುನ್ನೋಟ
              </span>
            )}
          </div>

          <div
            ref={mapContainerRef}
            className="h-[260px] w-full overflow-hidden rounded-xl border border-[#D4CCB8] bg-[#EEF2EB] sm:h-[340px]"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#46634D]">
            <div className="flex flex-wrap items-center gap-3">
              {(['AVAILABLE', 'HIGH_CAPACITY', 'NEARLY_FULL', 'UNAVAILABLE'] as HubStatus[]).map(
                (st) => (
                  <span key={st} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: HUB_COLORS[st] }}
                    />
                    {HUB_STATUS_LABELS[st].en}
                  </span>
                )
              )}
            </div>
            {shipment && (
              <span className="inline-flex items-center gap-1 font-medium text-[#1B3B24]">
                <Truck className="h-3.5 w-3.5 text-[#2F6B3F]" />
                {shipment.driver_name} · {shipment.speed_kmh} km/h
              </span>
            )}
          </div>
        </div>
      </div>

      {/* All Hubs Directory Cards */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {hubs.map((hub) => {
          const pctUsed = Math.min(
            100,
            Math.round(
              ((hub.daily_capacity_kg - hub.available_capacity_kg) /
                Math.max(hub.daily_capacity_kg, 1)) *
                100
            )
          )
          return (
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
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-[#46634D]">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {hub.address}
                  </p>
                </div>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                  style={{ backgroundColor: HUB_COLORS[hub.status] ?? '#46634D' }}
                >
                  {HUB_STATUS_LABELS[hub.status]?.en ?? hub.status}
                </span>
              </div>

              <div className="mt-3 space-y-1.5">
                <div className="flex justify-between text-[11px] font-medium text-[#46634D]">
                  <span>Available Capacity / ಲಭ್ಯ ಸಾಮರ್ಥ್ಯ</span>
                  <span className="font-bold text-[#1B3B24]">
                    {Math.round(hub.available_capacity_kg)} / {Math.round(hub.daily_capacity_kg)} kg
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#ECE6D8]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pctUsed}%`,
                      backgroundColor: HUB_COLORS[hub.status] ?? '#2F6B3F',
                    }}
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1">
                {hub.supported_commodities.slice(0, 4).map((c) => (
                  <span
                    key={c}
                    className="rounded-md bg-[#FAF8F2] px-2 py-0.5 text-[10px] font-medium text-[#35533C]"
                  >
                    {c}
                  </span>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#EFE9DB] pt-2.5 text-[11px] text-[#46634D]">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" />
                  {hub.contact_phone}
                </span>
                <span>{hub.has_cold_storage ? 'Cold Storage' : 'Ambient Hub'}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
