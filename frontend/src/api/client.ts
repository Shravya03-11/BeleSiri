export type Grade = 'A' | 'B' | 'C'
export type RiskLevel = 'NORMAL' | 'ELEVATED_RISK' | 'CRASH_ALERT'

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

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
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
  getMarketPrices: (commodity?: string, district?: string) => {
    const qs = new URLSearchParams()
    if (commodity) qs.set('commodity', commodity)
    if (district) qs.set('district', district)
    const q = qs.toString()
    return request<MarketPriceRecord[]>(`/api/market-prices${q ? `?${q}` : ''}`)
  },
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
  saveLanguagePref: (languageCode: string) =>
    request<{ saved: boolean }>('/api/preferences/language', {
      method: 'POST',
      body: JSON.stringify({ session_key: 'default', language_code: languageCode }),
    }),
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
}
