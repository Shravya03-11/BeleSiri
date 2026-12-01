"""Pydantic v2 schemas for BeleSiri full-stack API & Market Intelligence."""

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class Grade(str, Enum):
    A = "A"
    B = "B"
    C = "C"


class RiskLevel(str, Enum):
    NORMAL = "NORMAL"
    ELEVATED_RISK = "ELEVATED_RISK"
    CRASH_ALERT = "CRASH_ALERT"


class CommodityCreate(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    kannada_name: str = Field(default="", max_length=80)
    category: str = Field(min_length=2, max_length=40)
    default_unit: str = Field(default="₹/kg", max_length=20)


class CommodityOut(BaseModel):
    id: int
    name: str
    kannada_name: str
    category: str
    default_unit: str
    has_market_data: bool
    latest_modal_price_per_kg: Optional[float] = None
    latest_market_name: Optional[str] = None
    latest_change_pct: Optional[float] = None
    latest_trend: Optional[str] = None
    source_type: Optional[str] = None


class FarmerCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    phone: str = Field(min_length=6, max_length=25)
    district: str = Field(min_length=2, max_length=60)
    village: str = Field(default="", max_length=100)
    preferred_language: str = Field(default="kn", max_length=10)


class FarmerOut(FarmerCreate):
    id: int
    created_at: str


class BuyerCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    buyer_type: str = Field(min_length=2, max_length=60)
    hub_name: str = Field(min_length=2, max_length=60)
    district: str = Field(min_length=2, max_length=60)
    phone: str = Field(min_length=6, max_length=25)
    commodity: str = Field(default="chrysanthemum", max_length=40)
    accepted_grades: List[Grade] = Field(default_factory=lambda: [Grade.A, Grade.B])
    offer_price_per_kg: float = Field(gt=0, le=5000)
    available_capacity_kg: float = Field(gt=0, le=100000)
    handling_cost_per_kg: float = Field(ge=0, le=500, default=0.5)
    commission_pct: float = Field(ge=0, le=0.25, default=0.02)


class BuyerOut(BaseModel):
    id: int
    name: str
    buyer_type: str
    hub_name: str
    district: str
    phone: str
    commodity: str
    accepted_grades: List[str]
    offer_price_per_kg: float
    available_capacity_kg: float
    handling_cost_per_kg: float
    commission_pct: float
    is_demo: bool


class MarketPriceOut(BaseModel):
    id: int
    commodity: str
    market_name: str
    district: str
    state: str
    min_price_per_kg: float
    max_price_per_kg: float
    modal_price_per_kg: float
    prev_modal_price_per_kg: float
    price_change_pct: float
    trend: str
    price_date: str
    arrivals_tons: float
    avg_arrivals_tons: float
    demand_index: float
    source: str
    source_type: str
    last_updated: str


class PriceHistoryPoint(BaseModel):
    price_date: str
    market_name: str
    district: str
    min_price_per_kg: float
    max_price_per_kg: float
    modal_price_per_kg: float
    arrivals_tons: float
    source: str
    source_type: str
    is_delayed: bool


class MarketTrendResponse(BaseModel):
    commodity: str
    market_name: str
    days: int
    data_available: bool
    unit: str
    data_status: str
    source: str
    last_updated: str
    latest_modal: Optional[float] = None
    previous_modal: Optional[float] = None
    avg_period: Optional[float] = None
    change_pct: Optional[float] = None
    trend_direction: str
    available_markets: List[str]
    series: List[PriceHistoryPoint]


class MarketCompareResponse(BaseModel):
    commodities: List[str]
    days: int
    unit: str
    data_status: str
    series: List[Dict[str, Any]]
    market_comparison: List[Dict[str, Any]]


class MarketRiskSummary(BaseModel):
    hub_name: str
    district: str
    commodity: str
    spot_price_per_kg: float
    avg_7d_price_per_kg: float
    min_price_per_kg: float
    max_price_per_kg: float
    price_drop_pct: float
    arrivals_today_tons: float
    avg_7d_arrivals_tons: float
    arrival_surge_ratio: float
    demand_index: float
    harvest_cost_per_kg: float
    estimated_mandi_net_per_kg: float
    risk_score: float
    risk_level: RiskLevel
    advisory: str
    price_date: str
    source: str
    source_type: str
    last_updated: str


class MarketRiskResponse(BaseModel):
    commodity: str
    data_source: str
    hubs: List[MarketRiskSummary]


class MarketCsvImportRequest(BaseModel):
    csv_text: str = Field(min_length=10)


class MarketWatchAlertOut(BaseModel):
    id: int
    commodity: str
    market_name: str
    district: str
    previous_price_per_kg: float
    latest_price_per_kg: float
    avg_7d_price_per_kg: float
    pct_change: float
    previous_date: str
    latest_date: str
    source: str
    source_type: str
    severity: str
    downward_streak: int
    best_alternative_market: str
    best_alternative_price_per_kg: Optional[float] = None
    matching_buyer_count: int
    summary_note: str
    suggested_action: str
    is_read: bool
    is_demo_threshold: bool
    evaluated_at: str


class MarketWatchPreferencesIn(BaseModel):
    followed_crops: List[str] = Field(default_factory=list)
    followed_markets: List[str] = Field(default_factory=list)
    watch_pct: float = Field(ge=1.0, le=50.0, default=5.0)
    significant_pct: float = Field(ge=2.0, le=60.0, default=10.0)
    critical_pct: float = Field(ge=5.0, le=80.0, default=20.0)


class MarketWatchPreferencesOut(MarketWatchPreferencesIn):
    updated_at: str


class MarketWatchStatusOut(BaseModel):
    engine_active: bool
    last_evaluated_at: str
    active_alert_count: int
    critical_count: int
    significant_count: int
    watch_count: int
    unread_count: int
    agmarknet_configured: bool
    thresholds: Dict[str, float]
    threshold_note: str


class OptimizeRequest(BaseModel):
    commodity: str = "chrysanthemum"
    origin_hub: str = "Chikkaballapur"
    quantity_kg: float = Field(gt=0, le=100000, default=500)
    grade: Grade = Grade.B
    hours_since_harvest: float = Field(ge=0, le=240, default=4.0)
    rejected_buyer_ids: List[int] = Field(default_factory=list)
    extra_delay_hours: float = Field(ge=0, le=72, default=0.0)
    remaining_freshness_override_hours: Optional[float] = Field(default=None, ge=0.0)


class CostBreakdown(BaseModel):
    gross_offer_per_kg: float
    gross_value_total: float
    transport_per_kg: float
    transport_total: float
    handling_per_kg: float
    handling_total: float
    commission_per_kg: float
    commission_total: float
    spoilage_loss_per_kg: float
    net_return_per_kg: float


class BuyerAllocation(BaseModel):
    buyer_id: int
    buyer_name: str
    buyer_type: str
    hub_name: str
    district: str
    phone: str
    allocated_kg: float
    available_capacity_kg: float
    distance_km: float
    transit_hours: float
    breakdown: CostBreakdown
    total_net_return: float
    recovery_vs_mandi: float
    reasons: List[str]
    is_demo: bool


class DisqualifiedBuyer(BaseModel):
    buyer_id: int
    buyer_name: str
    buyer_type: str
    reason: str


class LotSummary(BaseModel):
    commodity: str
    origin_hub: str
    quantity_kg: float
    grade: Grade
    remaining_shelf_life_hours: float
    local_mandi_net_per_kg: float
    local_mandi_total_net: float


class RecommendedPlan(BaseModel):
    primary: Optional[BuyerAllocation] = None
    split_allocations: List[BuyerAllocation] = Field(default_factory=list)
    zero_dump_salvage_mode: bool = False
    total_allocated_kg: float = 0.0
    total_net_return: float = 0.0
    total_recovery_vs_mandi: float = 0.0


class OptimizeResponse(BaseModel):
    lot_summary: LotSummary
    recommended_plan: RecommendedPlan
    ranked_alternatives: List[BuyerAllocation]
    disqualified_buyers: List[DisqualifiedBuyer]


class FarmerListingCreate(BaseModel):
    farmer_name: str = Field(min_length=2, max_length=80)
    farmer_phone: str = Field(min_length=6, max_length=25)
    crop_name: str = Field(min_length=2, max_length=80)
    quantity_kg: float = Field(gt=0, le=100000)
    grade: Grade = Grade.B
    asking_rate_per_kg: float = Field(gt=0, le=5000)
    location_name: str = Field(min_length=2, max_length=80)
    district: str = Field(default="", max_length=80)
    village_note: str = Field(default="", max_length=140)
    harvest_date: str = Field(default="", max_length=40)
    hours_since_harvest: float = Field(ge=0, le=240, default=2.0)
    storage_note: str = Field(default="", max_length=160)
    variety: str = Field(default="", max_length=80)
    packaging_type: str = Field(default="", max_length=80)
    photo_data_url: str = Field(default="")


class FarmerListingOut(BaseModel):
    id: int
    farmer_name: str
    farmer_phone: str
    crop_name: str
    normalized_commodity: str
    quantity_kg: float
    grade: Grade
    asking_rate_per_kg: float
    location_name: str
    district: str
    village_note: str
    harvest_date: str
    lat: float
    lng: float
    hours_since_harvest: float
    storage_note: str
    photo_data_url: str
    is_demo: bool
    data_source: str
    status: str
    tracking_id: Optional[str] = None
    assigned_hub_id: Optional[int] = None
    current_stage: str = "PRODUCE_LISTED"
    created_at: str
    distance_km: Optional[float] = None
    estimated_travel_hours: Optional[float] = None


class BuyerRequirementCreate(BaseModel):
    buyer_name: str = Field(min_length=2, max_length=100)
    buyer_category: str = Field(min_length=2, max_length=60)
    buyer_phone: str = Field(min_length=6, max_length=25)
    location_name: str = Field(min_length=2, max_length=80)
    district: str = Field(default="", max_length=80)
    crop_name: str = Field(min_length=2, max_length=80)
    required_quantity_kg: float = Field(gt=0, le=100000)
    acceptable_grade: Grade = Grade.B
    max_price_per_kg: float = Field(gt=0, le=5000)
    delivery_date: str = Field(default="Today / Tomorrow", max_length=40)
    notes: str = Field(default="", max_length=160)


class BuyerRequirementOut(BaseModel):
    id: int
    buyer_name: str
    buyer_category: str
    buyer_phone: str
    location_name: str
    district: str
    crop_name: str
    required_quantity_kg: float
    acceptable_grade: Grade
    max_price_per_kg: float
    delivery_date: str
    notes: str
    is_demo: bool
    data_source: str
    created_at: str


class MatchedListingOut(BaseModel):
    requirement_id: int
    listing_id: int
    crop_name: str
    farmer_name: str
    farmer_phone: str
    farmer_location: str
    buyer_name: str
    buyer_location: str
    buyer_category: str
    distance_km: float
    farmer_rate_per_kg: float
    buyer_max_price_per_kg: float
    available_kg: float
    required_kg: float
    grade: Grade
    estimated_transport_inr: float
    estimated_net_return_inr: float
    match_reason: str


class OfferCreate(BaseModel):
    listing_id: int
    buyer_name: str = Field(min_length=2, max_length=100)
    buyer_phone: str = Field(min_length=6, max_length=25)
    buyer_location: str = Field(min_length=2, max_length=80)
    offered_price_per_kg: float = Field(gt=0, le=5000)
    quantity_kg: float = Field(gt=0, le=100000)
    pickup_note: str = Field(default="", max_length=160)


class OfferOut(BaseModel):
    id: int
    listing_id: int
    crop_name: str
    farmer_name: str
    farmer_location: str
    buyer_name: str
    buyer_phone: str
    buyer_location: str
    offered_price_per_kg: float
    quantity_kg: float
    pickup_note: str
    status: str
    created_at: str


class OrderOut(BaseModel):
    id: int
    listing_id: int
    offer_id: Optional[int] = None
    crop_name: str
    farmer_name: str
    buyer_name: str
    quantity_kg: float
    agreed_price_per_kg: float
    total_amount_inr: float
    pickup_note: str
    status: str
    created_at: str


class NotificationOut(BaseModel):
    id: int
    target_role: str
    title: str
    message: str
    notif_type: str
    is_read: bool
    created_at: str


class LanguagePreferenceIn(BaseModel):
    session_key: str = Field(default="default", max_length=64)
    language_code: str = Field(min_length=2, max_length=10)


class ImpactMetrics(BaseModel):
    total_rescues: int
    total_kg_rescued: float
    total_net_recovery_inr: float
    total_avoided_loss_inr: float
    waste_diverted_pct: float
    is_simulated: bool = True


# --- Supply Chain: Hubs, Quality Inspection, Tracking, Shipments & UPI Payments ---


class CollectionHubOut(BaseModel):
    id: int
    hub_code: str
    name: str
    district: str
    address: str
    lat: float
    lng: float
    operating_hours: str
    contact_phone: str
    operator_name: str
    supported_commodities: List[str]
    daily_capacity_kg: float
    available_capacity_kg: float
    storage_capacity_kg: float
    has_cold_storage: bool
    has_sorting_grading: bool
    status: str
    incoming_stock_kg: float
    outgoing_stock_kg: float
    distance_km: Optional[float] = None
    travel_hours: Optional[float] = None
    estimated_transport_inr: Optional[float] = None
    reasons: List[str] = Field(default_factory=list)


class HubCapacityUpdate(BaseModel):
    available_capacity_kg: float = Field(ge=0, le=100000)
    status: str = Field(pattern="^(AVAILABLE|HIGH_CAPACITY|NEARLY_FULL|UNAVAILABLE)$")
    incoming_stock_kg: Optional[float] = Field(default=None, ge=0)
    outgoing_stock_kg: Optional[float] = Field(default=None, ge=0)


class HubBookingCreate(BaseModel):
    hub_id: int
    listing_id: int
    farmer_name: str = Field(min_length=2, max_length=80)
    commodity: str = Field(min_length=2, max_length=60)
    quantity_kg: float = Field(gt=0, le=100000)
    scheduled_slot: str = Field(default="Today 10:00 AM - 12:00 PM", max_length=80)


class HubBookingOut(BaseModel):
    id: int
    booking_code: str
    hub_id: int
    hub_name: str
    listing_id: int
    farmer_name: str
    commodity: str
    quantity_kg: float
    scheduled_slot: str
    status: str
    created_at: str


class QualityInspectCreate(BaseModel):
    listing_id: int
    hub_id: int
    commodity: str = Field(min_length=2, max_length=60)
    quantity_received_kg: float = Field(gt=0, le=100000)
    condition: str = Field(default="Good", max_length=60)
    freshness: str = Field(default="High", max_length=40)
    size_uniformity: str = Field(default="Uniform", max_length=60)
    colour_appearance: str = Field(default="Vibrant & clean", max_length=80)
    visible_damage_pct: float = Field(ge=0, le=100, default=2.0)
    spoilage_pct: float = Field(ge=0, le=100, default=0.5)
    moisture_pct: Optional[float] = Field(default=None, ge=0, le=100)
    assigned_grade: Optional[str] = Field(default=None, pattern="^(A|B|C|REJECTED)$")
    photo_data_url: str = Field(default="")
    inspector_name: str = Field(min_length=2, max_length=80, default="Hub Operator")
    notes: str = Field(default="", max_length=200)


class QualityInspectionOut(BaseModel):
    id: int
    inspection_code: str
    listing_id: int
    hub_id: int
    hub_name: str
    commodity: str
    quantity_received_kg: float
    condition: str
    freshness: str
    size_uniformity: str
    colour_appearance: str
    visible_damage_pct: float
    spoilage_pct: float
    moisture_pct: Optional[float] = None
    criteria_used: Dict[str, Any]
    assigned_grade: str
    inspection_status: str
    photo_data_url: str
    inspector_name: str
    notes: str
    buyer_decision: str
    buyer_reason: str
    inspected_at: str


class QualityDecisionIn(BaseModel):
    listing_id: int
    inspection_id: int
    buyer_name: str = Field(min_length=2, max_length=80)
    decision: str = Field(pattern="^(ACCEPTED|REINSPECT_REQUESTED|REJECTED)$")
    reason: str = Field(default="", max_length=200)


class TrackingEventOut(BaseModel):
    id: int
    listing_id: int
    tracking_id: str
    stage_index: int
    stage_key: str
    stage_label: str
    actor_role: str
    actor_name: str
    location_name: str
    notes: str
    photo_data_url: str
    next_expected_action: str
    is_demo: bool
    created_at: str


class ConsignmentStatusUpdate(BaseModel):
    stage_key: str
    actor_name: str = Field(default="Hub Operator", max_length=80)
    location_name: str = Field(default="Collection Hub", max_length=80)
    notes: str = Field(default="", max_length=200)
    photo_data_url: str = Field(default="")


class ShipmentLocationIn(BaseModel):
    listing_id: int
    mode: str = Field(pattern="^(GPS_LIVE|MANUAL_MILESTONE)$", default="MANUAL_MILESTONE")
    lat: float
    lng: float
    location_label: str = Field(min_length=2, max_length=120)
    speed_kmh: float = Field(ge=0, le=120, default=35.0)
    driver_name: str = Field(default="Assigned Logistics Partner", max_length=80)
    eta_minutes: int = Field(ge=0, le=2000, default=45)


class ShipmentLocationOut(ShipmentLocationIn):
    id: int
    tracking_id: str
    updated_at: str


class PaymentCreateOrderIn(BaseModel):
    order_id: int
    buyer_name: str = Field(min_length=2, max_length=100)
    payment_method: str = Field(pattern="^(UPI|BANK_TRANSFER)$", default="UPI")
    distance_km: float = Field(ge=0, le=1000, default=30.0)
    upi_vpa: str = Field(default="buyer@okicici", max_length=80)


class PaymentVerifyIn(BaseModel):
    payment_id: int
    gateway_order_id: str
    gateway_payment_id: str
    signature: str


class PaymentOut(BaseModel):
    id: int
    payment_ref: str
    order_id: int
    listing_id: int
    buyer_name: str
    farmer_name: str
    quantity_kg: float
    price_per_kg: float
    gross_amount_inr: float
    transport_fee_inr: float
    handling_fee_inr: float
    commission_inr: float
    other_charges_inr: float
    net_farmer_payout_inr: float
    payment_method: str
    gateway_mode: str
    gateway_order_id: str
    gateway_payment_id: str
    upi_vpa_masked: str
    upi_intent_uri: str
    test_signature_preview: Optional[str] = None
    status: str
    is_simulated: bool
    created_at: str
    verified_at: Optional[str] = None


class TransactionReceiptOut(BaseModel):
    id: int
    receipt_number: str
    payment_id: int
    order_id: int
    listing_id: int
    tracking_id: str
    issued_to_farmer: str
    issued_to_buyer: str
    gross_amount_inr: float
    deductions_inr: float
    net_farmer_payout_inr: float
    gateway_mode: str
    is_simulated: bool
    issued_at: str


# --- AI Crop Vision & Crop-Specific Freshness Monitor Schemas ---


class VisionAnalyzeRequest(BaseModel):
    images: List[str] = Field(min_length=1, max_length=4)
    crop_hint: Optional[str] = Field(default=None, max_length=60)
    listing_id: Optional[int] = None
    image_role: str = Field(default="farmer_upload", pattern="^(farmer_upload|hub_inspection)$")
    angle_labels: List[str] = Field(default_factory=list)


class VisionConfirmCropRequest(BaseModel):
    recognition_id: Optional[int] = None
    listing_id: int
    confirmed_crop: str = Field(min_length=2, max_length=60)
    variety: str = Field(default="", max_length=80)
    harvest_datetime: Optional[str] = None
    maturity_stage: str = Field(default="Market Mature", max_length=60)
    packaging_type: str = Field(default="", max_length=80)


class CropMetadataCreate(BaseModel):
    commodity: str = Field(min_length=2, max_length=60)
    variety: str = Field(default="Standard", max_length=80)
    category: str = Field(default="Vegetables", max_length=40)
    ambient_min_hours: float = Field(gt=0, default=48.0)
    ambient_max_hours: float = Field(gt=0, default=96.0)
    cold_min_hours: float = Field(gt=0, default=168.0)
    cold_max_hours: float = Field(gt=0, default=336.0)
    recommended_temp_min_c: float = 4.0
    recommended_temp_max_c: float = 12.0
    recommended_humidity_min_pct: float = 85.0
    recommended_humidity_max_pct: float = 95.0
    storage_type: str = Field(default="Ventilated clean crates", max_length=120)
    perishability_tier: str = Field(default="PERISHABLE")
    respiration_behavior: str = Field(default="Standard post-harvest produce handling.")
    source_reference: str = Field(default="Agronomy Reference Entry")
    conditions_and_limitations: str = Field(default="Actual life varies with field heat and bruising.")


class StorageConditionIn(BaseModel):
    listing_id: int
    hub_id: Optional[int] = None
    storage_type: str = Field(min_length=2, max_length=120)
    temperature_c: Optional[float] = Field(default=None, ge=-5.0, le=55.0)
    humidity_pct: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    packaging_type: str = Field(default="Ventilated plastic crates", max_length=100)
    sensor_or_manual: str = Field(default="MANUAL_LOGGED", pattern="^(SENSOR_LIVE|MANUAL_LOGGED)$")
    recorded_by: str = Field(default="Hub Operator", max_length=80)
    notes: str = Field(default="", max_length=200)


class FreshnessReassessIn(BaseModel):
    listing_id: int
    stage_key: Optional[str] = None
    actor_role: str = Field(default="hub_operator", max_length=40)
    actor_name: str = Field(default="BeleSiri Monitor", max_length=80)
    notes: str = Field(default="", max_length=200)
