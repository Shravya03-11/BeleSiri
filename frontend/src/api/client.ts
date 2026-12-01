export type Grade = 'A' | 'B' | 'C'
export type RiskLevel = 'NORMAL' | 'ELEVATED_RISK' | 'CRASH_ALERT'

export interface CommodityItem {
  id: number
  name: string
  kannada_name: string
  category: string
  default_unit: string
  has_market_data: boolean
  latest_modal_price_per_kg: number | null
  latest_market_name: string | null
  latest_change_pct: number | null
  latest_trend: 'UP' | 'DOWN' | 'STABLE' | null
  source_type: string | null
}

export interface MarketPriceRecord {
  id: number
  commodity: string
  market_name: string
  district: string
  state: string
  min_price_per_kg: number
  max_price_per_kg: number
  modal_price_per_kg: number
  prev_modal_price_per_kg: number
  price_change_pct: number
  trend: 'UP' | 'DOWN' | 'STABLE'
  price_date: string
  arrivals_tons: number
  avg_arrivals_tons: number
  demand_index: number
  source: string
  source_type: string
  last_updated: string
}

export interface PriceHistoryPoint {
  price_date: string
  market_name: string
  district: string
  min_price_per_kg: number
  max_price_per_kg: number
  modal_price_per_kg: number
  arrivals_tons: number
  source: string
  source_type: string
  is_delayed: boolean
}

export interface MarketTrendResponse {
  commodity: string
  market_name: string
  days: number
  data_available: boolean
  unit: string
  data_status: 'live' | 'delayed' | 'csv_import' | 'demonstration' | 'unavailable'
  source: string
  last_updated: string
  latest_modal: number | null
  previous_modal: number | null
  avg_period: number | null
  change_pct: number | null
  trend_direction: 'UP' | 'DOWN' | 'STABLE' | 'UNAVAILABLE'
  available_markets: string[]
  series: PriceHistoryPoint[]
}

export interface MarketCompareResponse {
  commodities: string[]
  days: number
  unit: string
  data_status: string
  series: Record<string, string | number>[]
  market_comparison: {
    commodity: string
    market_name: string
    district: string
    modal_price_per_kg: number
    arrivals_tons: number
    source_type: string
  }[]
}

export interface DiscoveryResponse {
  popular_commodities: {
    commodity: string
    market_name: string
    district: string
    modal_price_per_kg: number
    change_pct: number
    arrivals_tons: number
    arrival_ratio: number
    source_type: string
    price_date: string
  }[]
  declining_prices: {
    commodity: string
    market_name: string
    district: string
    modal_price_per_kg: number
    change_pct: number
    price_date: string
  }[]
  rising_prices: {
    commodity: string
    market_name: string
    district: string
    modal_price_per_kg: number
    change_pct: number
    price_date: string
  }[]
  high_arrivals: {
    commodity: string
    market_name: string
    arrivals_tons: number
    arrival_ratio: number
    modal_price_per_kg: number
  }[]
  better_markets: {
    commodity: string
    low_market: string
    low_price: number
    best_market: string
    best_price: number
    spread_per_kg: number
  }[]
  buyer_opportunities: {
    buyer_name: string
    buyer_type: string
    hub_name: string
    commodity: string
    offer_price_per_kg: number
    available_capacity_kg: number
    is_demo: boolean
  }[]
  active_listing_count: number
  data_label: string
}

export interface MarketWatchAlert {
  id: number
  commodity: string
  market_name: string
  district: string
  previous_price_per_kg: number
  latest_price_per_kg: number
  avg_7d_price_per_kg: number
  pct_change: number
  previous_date: string
  latest_date: string
  source: string
  source_type: string
  severity: 'CRITICAL' | 'SIGNIFICANT' | 'WATCH'
  downward_streak: number
  best_alternative_market: string
  best_alternative_price_per_kg: number | null
  matching_buyer_count: number
  summary_note: string
  suggested_action: string
  is_read: boolean
  is_demo_threshold: boolean
  evaluated_at: string
}

export interface MarketWatchPreferences {
  followed_crops: string[]
  followed_markets: string[]
  watch_pct: number
  significant_pct: number
  critical_pct: number
  updated_at?: string
}

export interface MarketWatchStatus {
  engine_active: boolean
  last_evaluated_at: string
  active_alert_count: number
  critical_count: number
  significant_count: number
  watch_count: number
  unread_count: number
  agmarknet_configured: boolean
  thresholds: { watch_pct: number; significant_pct: number; critical_pct: number }
  threshold_note: string
}

export interface MarketRiskSummary {
  hub_name: string
  district: string
  commodity: string
  spot_price_per_kg: number
  avg_7d_price_per_kg: number
  min_price_per_kg: number
  max_price_per_kg: number
  price_drop_pct: number
  arrival_surge_ratio: number
  risk_score: number
  risk_level: RiskLevel
  advisory: string
  price_date: string
  source: string
  source_type: string
  last_updated: string
}

export interface MarketRiskResponse {
  commodity: string
  data_source: string
  hubs: MarketRiskSummary[]
}

export interface BuyerProfile {
  id: number
  name: string
  buyer_type: string
  hub_name: string
  district: string
  phone: string
  commodity: string
  accepted_grades: string[]
  offer_price_per_kg: number
  available_capacity_kg: number
  handling_cost_per_kg: number
  commission_pct: number
  is_demo: boolean
}

export interface CreateBuyerProfilePayload {
  name: string
  buyer_type: string
  hub_name: string
  district: string
  phone: string
  commodity: string
  accepted_grades: Grade[]
  offer_price_per_kg: number
  available_capacity_kg: number
  handling_cost_per_kg: number
  commission_pct: number
}

export interface FarmerListing {
  id: number
  farmer_name: string
  farmer_phone: string
  crop_name: string
  normalized_commodity: string
  quantity_kg: number
  grade: Grade
  asking_rate_per_kg: number
  location_name: string
  district: string
  village_note: string
  harvest_date: string
  lat: number
  lng: number
  hours_since_harvest: number
  storage_note: string
  photo_data_url: string
  is_demo: boolean
  data_source: string
  status: 'AVAILABLE' | 'SOLD'
  tracking_id?: string | null
  assigned_hub_id?: number | null
  current_stage?: string
  created_at: string
  distance_km: number | null
  estimated_travel_hours: number | null
}

export interface CreateFarmerListingPayload {
  farmer_name: string
  farmer_phone: string
  crop_name: string
  quantity_kg: number
  grade: Grade
  asking_rate_per_kg: number
  location_name: string
  district?: string
  village_note?: string
  harvest_date?: string
  hours_since_harvest: number
  storage_note?: string
  variety?: string
  packaging_type?: string
  photo_data_url?: string
}

export interface BuyerRequirement {
  id: number
  buyer_name: string
  buyer_category: string
  buyer_phone: string
  location_name: string
  district: string
  crop_name: string
  required_quantity_kg: number
  acceptable_grade: Grade
  max_price_per_kg: number
  delivery_date: string
  notes: string
  is_demo: boolean
  data_source: string
  created_at: string
}

export interface CreateBuyerRequirementPayload {
  buyer_name: string
  buyer_category: string
  buyer_phone: string
  location_name: string
  district?: string
  crop_name: string
  required_quantity_kg: number
  acceptable_grade: Grade
  max_price_per_kg: number
  delivery_date: string
  notes: string
}

export interface MatchedListing {
  requirement_id: number
  listing_id: number
  crop_name: string
  farmer_name: string
  farmer_phone: string
  farmer_location: string
  buyer_name: string
  buyer_location: string
  buyer_category: string
  distance_km: number
  farmer_rate_per_kg: number
  buyer_max_price_per_kg: number
  available_kg: number
  required_kg: number
  grade: Grade
  estimated_transport_inr: number
  estimated_net_return_inr: number
  match_reason: string
}

export interface OfferRecord {
  id: number
  listing_id: number
  crop_name: string
  farmer_name: string
  farmer_location: string
  buyer_name: string
  buyer_phone: string
  buyer_location: string
  offered_price_per_kg: number
  quantity_kg: number
  pickup_note: string
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'COMPLETED'
  created_at: string
}

export interface CreateOfferPayload {
  listing_id: number
  buyer_name: string
  buyer_phone: string
  buyer_location: string
  offered_price_per_kg: number
  quantity_kg: number
  pickup_note: string
}

export interface OrderRecord {
  id: number
  listing_id: number
  offer_id: number | null
  crop_name: string
  farmer_name: string
  buyer_name: string
  quantity_kg: number
  agreed_price_per_kg: number
  total_amount_inr: number
  pickup_note: string
  status: 'CONFIRMED' | 'PICKUP_SCHEDULED' | 'DISPATCHED' | 'COMPLETED'
  created_at: string
}

export interface NotificationRecord {
  id: number
  target_role: string
  title: string
  message: string
  notif_type: string
  is_read: boolean
  created_at: string
}

export interface CostBreakdown {
  gross_offer_per_kg: number
  gross_value_total: number
  transport_per_kg: number
  transport_total: number
  handling_per_kg: number
  handling_total: number
  commission_per_kg: number
  commission_total: number
  spoilage_loss_per_kg: number
  net_return_per_kg: number
}

export interface BuyerAllocation {
  buyer_id: number
  buyer_name: string
  buyer_type: string
  hub_name: string
  district: string
  phone: string
  allocated_kg: number
  available_capacity_kg: number
  distance_km: number
  transit_hours: number
  breakdown: CostBreakdown
  total_net_return: number
  recovery_vs_mandi: number
  reasons: string[]
  is_demo: boolean
}

export interface OptimizeRequest {
  commodity: string
  origin_hub: string
  quantity_kg: number
  grade: Grade
  hours_since_harvest: number
  rejected_buyer_ids: number[]
  extra_delay_hours: number
}

export interface OptimizeResponse {
  lot_summary: {
    commodity: string
    origin_hub: string
    quantity_kg: number
    grade: Grade
    remaining_shelf_life_hours: number
    local_mandi_net_per_kg: number
    local_mandi_total_net: number
  }
  recommended_plan: {
    primary: BuyerAllocation | null
    split_allocations: BuyerAllocation[]
    zero_dump_salvage_mode: boolean
  }
  ranked_alternatives: BuyerAllocation[]
  disqualified_buyers: { buyer_id: number; buyer_name: string; reason: string }[]
}

export interface ImpactMetrics {
  total_rescues: number
  total_kg_rescued: number
  total_net_recovery_inr: number
  total_avoided_loss_inr: number
  waste_diverted_pct: number
  is_simulated: boolean
}

export type PortalRole = 'farmer' | 'buyer' | 'hub_operator'

export type HubStatus = 'AVAILABLE' | 'HIGH_CAPACITY' | 'NEARLY_FULL' | 'UNAVAILABLE'

export interface CollectionHub {
  id: number
  hub_code: string
  name: string
  district: string
  address: string
  lat: number
  lng: number
  operating_hours: string
  contact_phone: string
  operator_name: string
  supported_commodities: string[]
  daily_capacity_kg: number
  available_capacity_kg: number
  storage_capacity_kg: number
  has_cold_storage: boolean
  has_sorting_grading: boolean
  status: HubStatus
  incoming_stock_kg: number
  outgoing_stock_kg: number
  distance_km?: number | null
  travel_hours?: number | null
  estimated_transport_inr?: number | null
  reasons?: string[]
}

export interface NearbyHubResponse {
  origin_location: string
  origin_lat: number
  origin_lng: number
  recommended: CollectionHub | null
  alternatives: CollectionHub[]
  all_feasible: CollectionHub[]
  unavailable_or_skipped: { hub_id: number; hub_name: string; reason: string }[]
  cold_storage_preferred: boolean
}

export interface HubBooking {
  id: number
  booking_code: string
  hub_id: number
  hub_name: string
  listing_id: number
  farmer_name: string
  commodity: string
  quantity_kg: number
  scheduled_slot: string
  status: string
  created_at: string
}

export interface HubInventoryItem {
  id: number
  hub_id: number
  hub_name: string
  listing_id: number
  commodity: string
  quantity_kg: number
  assigned_grade: string
  storage_zone: string
  stock_status: string
  updated_at: string
}

export interface QualityInspectionReport {
  id: number
  inspection_code: string
  listing_id: number
  hub_id: number
  hub_name: string
  commodity: string
  quantity_received_kg: number
  condition: string
  freshness: string
  size_uniformity: string
  colour_appearance: string
  visible_damage_pct: number
  spoilage_pct: number
  moisture_pct: number | null
  criteria_used: Record<string, unknown>
  assigned_grade: 'A' | 'B' | 'C' | 'REJECTED'
  inspection_status: string
  photo_data_url: string
  inspector_name: string
  notes: string
  buyer_decision: string
  buyer_reason: string
  inspected_at: string
}

export interface QualityAuditEntry {
  id: number
  inspection_id: number
  listing_id: number
  actor_role: string
  actor_name: string
  action: string
  details: string
  created_at: string
}

export interface QualityReportDetail {
  listing_id: number
  latest_report: QualityInspectionReport
  reports: QualityInspectionReport[]
  audit_trail: QualityAuditEntry[]
}

export interface TrackingStageMeta {
  index: number
  key: string
  label: string
  description?: string
}

export interface TrackingEventRecord {
  id: number
  listing_id: number
  tracking_id: string
  stage_index: number
  stage_key: string
  stage_label: string
  actor_role: string
  actor_name: string
  location_name: string
  notes: string
  photo_data_url: string
  next_expected_action: string
  is_demo: boolean
  created_at: string
}

export interface ConsignmentTrackingResponse {
  listing: FarmerListing
  hub: CollectionHub | null
  events: TrackingEventRecord[]
  all_stages: TrackingStageMeta[]
}

export interface ShipmentLocationRecord {
  id: number
  listing_id: number
  tracking_id: string
  mode: 'GPS_LIVE' | 'MANUAL_MILESTONE'
  lat: number
  lng: number
  location_label: string
  speed_kmh: number
  driver_name: string
  eta_minutes: number
  updated_at: string
}

export interface PaymentRecord {
  id: number
  payment_ref: string
  order_id: number
  listing_id: number
  buyer_name: string
  farmer_name: string
  quantity_kg: number
  price_per_kg: number
  gross_amount_inr: number
  transport_fee_inr: number
  handling_fee_inr: number
  commission_inr: number
  other_charges_inr: number
  net_farmer_payout_inr: number
  payment_method: 'UPI' | 'BANK_TRANSFER'
  gateway_mode: string
  gateway_order_id: string
  gateway_payment_id: string
  upi_vpa_masked: string
  upi_intent_uri: string
  test_signature_preview?: string | null
  status: 'PENDING' | 'PAID' | 'PAYMENT_FAILED'
  is_simulated: boolean
  created_at: string
  verified_at?: string | null
}

export interface TransactionReceiptRecord {
  id: number
  receipt_number: string
  payment_id: number
  order_id: number
  listing_id: number
  tracking_id: string
  issued_to_farmer: string
  issued_to_buyer: string
  gross_amount_inr: number
  deductions_inr: number
  net_farmer_payout_inr: number
  gateway_mode: string
  is_simulated: boolean
  issued_at: string
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''

function roleHeader(role: PortalRole): Record<string, string> {
  return { 'X-BeleSiri-Role': role }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `API ${path} failed (${res.status})`)
  }
  return res.json() as Promise<T>
}

export const api = {
  health: () => request<{ status: string; agmarknet_configured: boolean }>('/api/health'),
  getLocations: () => request<string[]>('/api/locations'),
  getCommodities: (search?: string, category?: string) => {
    const qs = new URLSearchParams()
    if (search) qs.set('search', search)
    if (category && category !== 'All') qs.set('category', category)
    const q = qs.toString()
    return request<CommodityItem[]>(`/api/commodities${q ? `?${q}` : ''}`)
  },
  addCommodity: (payload: { name: string; kannada_name: string; category: string }) =>
    request<CommodityItem>('/api/commodities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMarketPrices: (commodity?: string, district?: string) => {
    const qs = new URLSearchParams()
    if (commodity) qs.set('commodity', commodity)
    if (district) qs.set('district', district)
    const q = qs.toString()
    return request<MarketPriceRecord[]>(`/api/market-prices${q ? `?${q}` : ''}`)
  },
  getMarketTrends: (commodity: string, market?: string, days = 30) => {
    const qs = new URLSearchParams({ commodity, days: String(days) })
    if (market && market !== 'All Markets') qs.set('market', market)
    return request<MarketTrendResponse>(`/api/market-prices/trends?${qs.toString()}`)
  },
  compareMarketPrices: (commodities: string[], days = 14) =>
    request<MarketCompareResponse>(
      `/api/market-prices/compare?commodities=${encodeURIComponent(commodities.join(','))}&days=${days}`
    ),
  getDiscovery: () => request<DiscoveryResponse>('/api/discovery'),
  syncAgmarknet: (commodity?: string) =>
    request<{ synced_count: number; message: string }>(
      `/api/market-prices/sync${commodity ? `?commodity=${encodeURIComponent(commodity)}` : ''}`,
      { method: 'POST' }
    ),
  importMarketCsv: (csvText: string) =>
    request<{ imported_count: number; source_type: string }>('/api/market-prices/import-csv', {
      method: 'POST',
      body: JSON.stringify({ csv_text: csvText }),
    }),
  getMarketRisk: (commodity: string) =>
    request<MarketRiskResponse>(`/api/market-risk?commodity=${encodeURIComponent(commodity)}`),
  getMarketWatchAlerts: (unreadOnly = false, commodity?: string) => {
    const qs = new URLSearchParams({ unread_only: String(unreadOnly) })
    if (commodity) qs.set('commodity', commodity)
    return request<MarketWatchAlert[]>(`/api/market-watch/alerts?${qs.toString()}`)
  },
  getMarketWatchHistory: () => request<MarketWatchAlert[]>('/api/market-watch/history'),
  markMarketAlertRead: (id: number) =>
    request<{ read: boolean }>(`/api/market-watch/alerts/${id}/read`, { method: 'PATCH' }),
  getMarketWatchPrefs: () => request<MarketWatchPreferences>('/api/market-watch/preferences'),
  saveMarketWatchPrefs: (prefs: MarketWatchPreferences) =>
    request<MarketWatchPreferences>('/api/market-watch/preferences', {
      method: 'POST',
      body: JSON.stringify(prefs),
    }),
  evaluateMarketWatch: () =>
    request<MarketWatchAlert[]>('/api/market-watch/evaluate', { method: 'POST' }),
  getMarketWatchStatus: () => request<MarketWatchStatus>('/api/market-watch/status'),
  getBuyers: (commodity?: string) =>
    request<BuyerProfile[]>(`/api/buyers${commodity ? `?commodity=${encodeURIComponent(commodity)}` : ''}`),
  registerBuyer: (payload: CreateBuyerProfilePayload) =>
    request<BuyerProfile>('/api/buyers', { method: 'POST', body: JSON.stringify(payload) }),
  getListings: (params?: {
    buyerLocation?: string
    crop?: string
    district?: string
    grade?: Grade | ''
    maxPrice?: number | null
    maxDistanceKm?: number | null
    includeSold?: boolean
  }) => {
    const qs = new URLSearchParams()
    if (params?.buyerLocation) qs.set('buyer_location', params.buyerLocation)
    if (params?.crop) qs.set('crop', params.crop)
    if (params?.district) qs.set('district', params.district)
    if (params?.grade) qs.set('grade', params.grade)
    if (params?.maxPrice) qs.set('max_price', String(params.maxPrice))
    if (params?.maxDistanceKm) qs.set('max_distance_km', String(params.maxDistanceKm))
    if (params?.includeSold !== undefined) qs.set('include_sold', String(params.includeSold))
    const q = qs.toString()
    return request<FarmerListing[]>(`/api/listings${q ? `?${q}` : ''}`)
  },
  createListing: (payload: CreateFarmerListingPayload) =>
    request<FarmerListing>('/api/listings', { method: 'POST', body: JSON.stringify(payload) }),
  updateListingStatus: (id: number, status: 'AVAILABLE' | 'SOLD') =>
    request<FarmerListing>(`/api/listings/${id}/status?status=${status}`, { method: 'PATCH' }),
  deleteListing: (id: number) =>
    request<{ deleted: boolean }>(`/api/listings/${id}`, { method: 'DELETE' }),
  getBuyerRequirements: () => request<BuyerRequirement[]>('/api/buyer-requirements'),
  createBuyerRequirement: (payload: CreateBuyerRequirementPayload) =>
    request<BuyerRequirement>('/api/buyer-requirements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMatches: () => request<MatchedListing[]>('/api/matches'),
  getOffers: () => request<OfferRecord[]>('/api/offers'),
  createOffer: (payload: CreateOfferPayload) =>
    request<OfferRecord>('/api/offers', { method: 'POST', body: JSON.stringify(payload) }),
  updateOfferStatus: (id: number, status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'COMPLETED') =>
    request<OfferRecord>(`/api/offers/${id}/status?status=${status}`, { method: 'PATCH' }),
  getOrders: () => request<OrderRecord[]>('/api/orders'),
  updateOrderStatus: (id: number, status: 'CONFIRMED' | 'PICKUP_SCHEDULED' | 'DISPATCHED' | 'COMPLETED') =>
    request<OrderRecord>(`/api/orders/${id}/status?status=${status}`, { method: 'PATCH' }),
  getNotifications: (role?: 'farmer' | 'buyer') =>
    request<NotificationRecord[]>(`/api/notifications${role ? `?role=${role}` : ''}`),
  markNotificationRead: (id: number) =>
    request<{ read: boolean }>(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  optimizeRescue: (payload: OptimizeRequest) =>
    request<OptimizeResponse>('/api/rescue/optimize', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  rerouteRescue: (payload: OptimizeRequest) =>
    request<OptimizeResponse>('/api/rescue/reroute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getImpact: () => request<ImpactMetrics>('/api/analytics/impact'),
  getLanguagePreference: (sessionKey = 'default') =>
    request<{ session_key: string; language_code: string }>(
      `/api/preferences/language?session_key=${encodeURIComponent(sessionKey)}`
    ),
  setLanguagePreference: (sessionKey = 'default', languageCode = 'kn') =>
    request<{ saved: boolean; language_code: string }>('/api/preferences/language', {
      method: 'POST',
      body: JSON.stringify({ session_key: sessionKey, language_code: languageCode }),
    }),

  // Supply Chain: Hubs, Bookings, Inventory
  getHubs: () => request<CollectionHub[]>('/api/hubs'),
  getNearbyHubs: (locationName: string, commodity: string, quantityKg: number) =>
    request<NearbyHubResponse>(
      `/api/hubs/nearby?location_name=${encodeURIComponent(locationName)}&commodity=${encodeURIComponent(
        commodity
      )}&quantity_kg=${quantityKg}`
    ),
  getHubBookings: () => request<HubBooking[]>('/api/hubs/bookings'),
  createHubBooking: (
    payload: {
      hub_id: number
      listing_id: number
      farmer_name: string
      commodity: string
      quantity_kg: number
      scheduled_slot: string
    },
    role: 'farmer' | 'hub_operator' = 'farmer'
  ) =>
    request<HubBooking>('/api/hubs/bookings', {
      method: 'POST',
      headers: roleHeader(role),
      body: JSON.stringify(payload),
    }),
  updateHubCapacity: (
    hubId: number,
    payload: {
      available_capacity_kg: number
      status: HubStatus
      incoming_stock_kg?: number
      outgoing_stock_kg?: number
    }
  ) =>
    request<CollectionHub>(`/api/hubs/${hubId}/capacity`, {
      method: 'PATCH',
      headers: roleHeader('hub_operator'),
      body: JSON.stringify(payload),
    }),
  getHubInventory: (hubId?: number) =>
    request<HubInventoryItem[]>(`/api/hubs/inventory${hubId ? `?hub_id=${hubId}` : ''}`),

  // Supply Chain: Quality Inspection & Grading
  getQualityCriteria: (commodity: string) =>
    request<{ commodity: string; criteria: Record<string, unknown> }>(
      `/api/quality/criteria/${encodeURIComponent(commodity)}`
    ),
  submitQualityInspection: (payload: {
    listing_id: number
    hub_id: number
    commodity: string
    quantity_received_kg: number
    condition: string
    freshness: string
    size_uniformity: string
    colour_appearance: string
    visible_damage_pct: number
    spoilage_pct: number
    moisture_pct?: number | null
    assigned_grade?: 'A' | 'B' | 'C' | 'REJECTED' | null
    photo_data_url?: string
    inspector_name: string
    notes?: string
  }) =>
    request<QualityInspectionReport>('/api/quality/inspect', {
      method: 'POST',
      headers: roleHeader('hub_operator'),
      body: JSON.stringify(payload),
    }),
  getQualityReports: (listingId?: number) =>
    request<QualityInspectionReport[]>(
      `/api/quality/reports${listingId ? `?listing_id=${listingId}` : ''}`
    ),
  getQualityReportDetail: (listingId: number) =>
    request<QualityReportDetail>(`/api/quality/reports/${listingId}`),
  submitQualityDecision: (payload: {
    listing_id: number
    inspection_id: number
    buyer_name: string
    decision: 'ACCEPTED' | 'REINSPECT_REQUESTED' | 'REJECTED'
    reason?: string
  }) =>
    request<QualityInspectionReport>('/api/quality/decision', {
      method: 'POST',
      headers: roleHeader('buyer'),
      body: JSON.stringify(payload),
    }),

  // Supply Chain: Consignment Tracking & Live/Milestone Shipment Map
  getConsignmentTracking: (identifier: string | number) =>
    request<ConsignmentTrackingResponse>(
      `/api/consignments/${encodeURIComponent(String(identifier))}/tracking`
    ),
  updateConsignmentStatus: (
    identifier: string | number,
    payload: {
      stage_key: string
      actor_name: string
      location_name: string
      notes?: string
      photo_data_url?: string
    },
    role: PortalRole
  ) =>
    request<TrackingEventRecord>(
      `/api/consignments/${encodeURIComponent(String(identifier))}/status`,
      {
        method: 'POST',
        headers: roleHeader(role),
        body: JSON.stringify(payload),
      }
    ),
  updateShipmentLocation: (
    payload: {
      listing_id: number
      mode: 'GPS_LIVE' | 'MANUAL_MILESTONE'
      lat: number
      lng: number
      location_label: string
      speed_kmh: number
      driver_name: string
      eta_minutes: number
    },
    role: 'hub_operator' | 'farmer' = 'hub_operator'
  ) =>
    request<ShipmentLocationRecord>('/api/shipments/location', {
      method: 'POST',
      headers: roleHeader(role),
      body: JSON.stringify(payload),
    }),
  getShipmentLocation: (listingId: number) =>
    request<ShipmentLocationRecord>(`/api/shipments/${listingId}`),

  // Supply Chain: UPI / Simulated Payment & Receipts
  createPaymentOrder: (payload: {
    order_id: number
    buyer_name: string
    payment_method: 'UPI' | 'BANK_TRANSFER'
    distance_km?: number
    upi_vpa?: string
  }) =>
    request<PaymentRecord>('/api/payments/create-order', {
      method: 'POST',
      headers: roleHeader('buyer'),
      body: JSON.stringify(payload),
    }),
  verifyPayment: (payload: {
    payment_id: number
    gateway_order_id: string
    gateway_payment_id: string
    signature: string
  }) =>
    request<PaymentRecord>('/api/payments/verify', {
      method: 'POST',
      headers: roleHeader('buyer'),
      body: JSON.stringify(payload),
    }),
  getPaymentsHistory: () => request<PaymentRecord[]>('/api/payments/history'),
  getTransactionReceipt: (identifier: number) =>
    request<TransactionReceiptRecord>(`/api/transactions/${identifier}/receipt`),

  // BeleSiri Crop Vision & Freshness Monitor
  analyzeCropVision: (payload: {
    images: string[]
    crop_hint?: string
    listing_id?: number | null
    image_role?: 'farmer_upload' | 'hub_inspection'
    angle_labels?: string[]
  }) =>
    request<CropVisionAnalysisResult>('/api/vision/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getVisionResults: (listingId: number) =>
    request<VisionHistoryBundle>(`/api/vision/results/${listingId}`),
  confirmVisionCrop: (payload: {
    recognition_id?: number | null
    listing_id: number
    confirmed_crop: string
    variety?: string
    harvest_datetime?: string
    maturity_stage?: string
    packaging_type?: string
  }) =>
    request<{
      listing_id: number
      confirmed_crop: string
      farmer_corrected: boolean
      freshness: FreshnessAssessment
    }>('/api/vision/confirm-crop', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getCropMetadata: () => request<CropMetadataRecord[]>('/api/crop-metadata'),
  recordStorageConditions: (
    payload: {
      listing_id: number
      hub_id?: number | null
      storage_type: string
      temperature_c?: number | null
      humidity_pct?: number | null
      packaging_type?: string
      sensor_or_manual?: 'SENSOR_LIVE' | 'MANUAL_LOGGED'
      recorded_by?: string
      notes?: string
    },
    role: 'hub_operator' | 'farmer' = 'hub_operator'
  ) =>
    request<{ storage_condition: StorageConditionRecord; freshness: FreshnessAssessment }>(
      '/api/storage/conditions',
      {
        method: 'POST',
        headers: roleHeader(role),
        body: JSON.stringify(payload),
      }
    ),
  getFreshnessEstimate: (listingId: number) =>
    request<FreshnessEstimateBundle>(`/api/freshness/estimate/${listingId}`),
  reassessFreshness: (payload: {
    listing_id: number
    stage_key?: string
    actor_role?: string
    actor_name?: string
    notes?: string
  }) =>
    request<FreshnessAssessment>('/api/freshness/reassess', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getFreshnessDashboard: (params?: {
    commodity?: string
    hubId?: number | null
    district?: string
    status?: string
    days?: number
  }) => {
    const qs = new URLSearchParams()
    if (params?.commodity) qs.set('commodity', params.commodity)
    if (params?.hubId) qs.set('hub_id', String(params.hubId))
    if (params?.district) qs.set('district', params.district)
    if (params?.status) qs.set('status', params.status)
    if (params?.days) qs.set('days', String(params.days))
    const q = qs.toString()
    return request<FreshnessDashboardResponse>(`/api/freshness/dashboard${q ? `?${q}` : ''}`)
  },
  getFreshnessAlerts: (unreadOnly = false, commodity?: string) => {
    const qs = new URLSearchParams({ unread_only: String(unreadOnly) })
    if (commodity) qs.set('commodity', commodity)
    return request<SpoilageAlertRecord[]>(`/api/freshness/alerts?${qs.toString()}`)
  },
  markFreshnessAlertRead: (alertId: number) =>
    request<{ read: boolean }>(`/api/freshness/alerts/${alertId}/read`, { method: 'PATCH' }),
  getConsignmentFreshnessHistory: (identifier: string | number) =>
    request<ConsignmentFreshnessHistory>(
      `/api/consignments/${encodeURIComponent(String(identifier))}/freshness-history`
    ),
}

export interface CropVisionCandidate {
  commodity: string
  confidence: number
  confidence_pct: number
}

export interface CropVisionAnalysisResult {
  recognition_id?: number
  defect_report_id?: number
  model_name: string
  model_version: string
  runtime: string
  analyzed_at: string
  preliminary_screening_only: boolean
  detected_crop: string
  evaluated_for_crop: string
  detected_variety: string
  confidence: number
  confidence_pct: number
  candidate_crops: CropVisionCandidate[]
  secondary_commodities: { commodity: string; confidence: number }[]
  multi_commodity_signal: number
  uncertain: boolean
  manual_inspection_recommended: boolean
  recommendation: string
  visible_condition: string
  estimated_visual_quality: string
  preliminary_grade: 'A' | 'B' | 'C' | null
  visible_defects: string[]
  estimated_damage_pct: number | null
  evaluation_criteria: { group: string; parameters_checked: string[] }
  pixel_metrics: Record<string, unknown>
  disclaimer: string
}

export interface VisionHistoryBundle {
  listing_id: number
  images: {
    id: number
    listing_id: number | null
    image_role: string
    angle_label: string
    image_data_url: string
    width: number
    height: number
    uploaded_at: string
  }[]
  recognition_results: Record<string, unknown>[]
  defect_reports: Record<string, unknown>[]
  latest_ai_recognition: Record<string, unknown> | null
  latest_ai_defect: Record<string, unknown> | null
  latest_human_inspection: QualityInspectionReport | null
}

export interface CropMetadataRecord {
  id: number
  commodity: string
  variety: string
  category: string
  ambient_min_hours: number
  ambient_max_hours: number
  cold_min_hours: number
  cold_max_hours: number
  recommended_temp_min_c: number
  recommended_temp_max_c: number
  recommended_humidity_min_pct: number
  recommended_humidity_max_pct: number
  storage_type: string
  perishability_tier: string
  respiration_behavior: string
  source_reference: string
  conditions_and_limitations: string
}

export interface StorageConditionRecord {
  id: number
  listing_id: number
  hub_id: number | null
  storage_type: string
  temperature_c: number | null
  humidity_pct: number | null
  packaging_type: string
  sensor_or_manual: 'SENSOR_LIVE' | 'MANUAL_LOGGED'
  recorded_by: string
  notes: string
  recorded_at: string
}

export type FreshnessStatus =
  | 'FRESH'
  | 'GOOD'
  | 'FRESHNESS_DECLINING'
  | 'USE_OR_DISPATCH_SOON'
  | 'HIGH_SPOILAGE_RISK'
  | 'SPOILED_REJECTED'

export interface FreshnessAssessment {
  id?: number
  listing_id: number
  stage_key: string
  remaining_min_hours: number
  remaining_max_hours: number
  estimated_usable_window_text: string
  freshness_status: FreshnessStatus
  spoilage_risk: string
  confidence_level: 'LOW' | 'MEDIUM' | 'HIGH'
  deteriorating_faster: boolean
  recommended_action: string
  inputs_used: string[]
  missing_inputs: string[]
  explanation: string
  assessed_at: string
}

export interface FreshnessEstimateBundle {
  listing: FarmerListing
  crop_metadata: CropMetadataRecord
  harvest_record: {
    id: number
    listing_id: number
    crop_name: string
    variety: string
    harvest_datetime: string
    listed_datetime: string
    collection_datetime: string
    maturity_stage: string
    packaging_type: string
    notes: string
  } | null
  storage_condition: StorageConditionRecord | null
  assessment: FreshnessAssessment
  comparison: {
    ai_preliminary: {
      detected_crop: string
      preliminary_grade: string | null
      visible_condition: string | null
      confidence_pct: number
      analyzed_at: string
      disclaimer: string
    } | null
    human_hub_inspection: {
      inspection_code: string
      hub_name: string
      assigned_grade: string
      freshness: string
      spoilage_pct: number
      inspector_name: string
      inspected_at: string
    } | null
    buyer_acceptance: {
      decision: string
      reason: string
    } | null
  }
  alerts: SpoilageAlertRecord[]
}

export interface SpoilageAlertRecord {
  id: number
  listing_id: number
  tracking_id: string
  commodity: string
  alert_type: string
  severity: 'CRITICAL' | 'HIGH' | 'MODERATE'
  freshness_status: FreshnessStatus
  reason: string
  recommended_action: string
  data_snapshot: Record<string, unknown>
  is_read: boolean
  created_at: string
}

export interface FreshnessDashboardConsignment {
  listing_id: number
  tracking_id: string
  farmer_name: string
  commodity: string
  quantity_kg: number
  district: string
  hub_id: number | null
  hub_name: string
  grade: string
  human_inspected: boolean
  current_stage: string
  is_demo: boolean
  freshness_status: FreshnessStatus
  spoilage_risk: string
  estimated_usable_window_text: string
  confidence_level: string
  deteriorating_faster: boolean
  recommended_action: string
  missing_storage_info: boolean
  temperature_c: number | null
  humidity_pct: number | null
  assessed_at: string
}

export interface FreshnessDashboardResponse {
  kpis: {
    total_active_consignments: number
    fresh_consignments: number
    urgent_dispatch_consignments: number
    high_spoilage_risk_consignments: number
    recently_inspected_count: number
    missing_storage_info_count: number
    avg_listing_to_collection_hours: number | null
  }
  freshness_by_crop: {
    commodity: string
    total_lots: number
    fresh_or_good: number
    urgent_or_risk: number
  }[]
  consignments: FreshnessDashboardConsignment[]
  alerts: SpoilageAlertRecord[]
}

export interface ConsignmentFreshnessHistory {
  listing_id: number
  tracking_id: string
  freshness_assessments: FreshnessAssessment[]
  inspection_history: {
    id: number
    listing_id: number
    event_source: string
    actor_role: string
    actor_name: string
    summary: string
    grade_snapshot: string
    details: Record<string, unknown>
    created_at: string
  }[]
  storage_logs: StorageConditionRecord[]
}
