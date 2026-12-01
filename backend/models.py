"""Pydantic v2 schemas for BeleSiri full-stack API."""

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class Commodity(str, Enum):
    CHRYSANTHEMUM = "chrysanthemum"
    TOMATO = "tomato"
    ONION = "onion"
    POTATO = "potato"
    MARIGOLD = "marigold"
    JASMINE = "jasmine"


class Grade(str, Enum):
    A = "A"
    B = "B"
    C = "C"


class RiskLevel(str, Enum):
    NORMAL = "NORMAL"
    ELEVATED_RISK = "ELEVATED_RISK"
    CRASH_ALERT = "CRASH_ALERT"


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


class OptimizeRequest(BaseModel):
    commodity: str = "chrysanthemum"
    origin_hub: str = "Chikkaballapur"
    quantity_kg: float = Field(gt=0, le=100000, default=500)
    grade: Grade = Grade.B
    hours_since_harvest: float = Field(ge=0, le=240, default=4.0)
    rejected_buyer_ids: List[int] = Field(default_factory=list)
    extra_delay_hours: float = Field(ge=0, le=72, default=0.0)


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
