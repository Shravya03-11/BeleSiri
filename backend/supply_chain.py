"""Supply-chain domain logic: commodity-specific quality criteria, hub recommender, and test-mode UPI verification."""

import hashlib
import hmac
import os
from typing import Any, Dict, List, Optional, Tuple

from market_service import normalize_commodity

# Configurable commodity-specific inspection standards
QUALITY_CRITERIA_BY_COMMODITY: Dict[str, Dict[str, Any]] = {
    "Tomato": {
        "category": "Vegetables",
        "requires_cold_storage": False,
        "parameters": ["Firmness", "Skin Colour & Ripeness", "Visible Blemishes (%)", "Spoilage (%)"],
        "grade_a": {"max_damage_pct": 3.0, "max_spoilage_pct": 1.0, "freshness_required": "High"},
        "grade_b": {"max_damage_pct": 8.0, "max_spoilage_pct": 4.0, "freshness_required": "Moderate"},
        "grade_c": {"max_damage_pct": 18.0, "max_spoilage_pct": 10.0, "freshness_required": "Any"},
    },
    "Spinach": {
        "category": "Leafy Vegetables",
        "requires_cold_storage": True,
        "parameters": ["Leaf Turgor", "Moisture Retention (%)", "Yellowing / Wilting (%)", "Cleanliness"],
        "grade_a": {"max_damage_pct": 2.0, "max_spoilage_pct": 1.0, "freshness_required": "High"},
        "grade_b": {"max_damage_pct": 7.0, "max_spoilage_pct": 3.5, "freshness_required": "Moderate"},
        "grade_c": {"max_damage_pct": 15.0, "max_spoilage_pct": 8.0, "freshness_required": "Any"},
    },
    "Chrysanthemum": {
        "category": "Flowers",
        "requires_cold_storage": True,
        "parameters": ["Petal Intactness", "Bloom Freshness", "Stem Strength", "Moisture / Wilting (%)"],
        "grade_a": {"max_damage_pct": 3.0, "max_spoilage_pct": 1.5, "freshness_required": "High"},
        "grade_b": {"max_damage_pct": 10.0, "max_spoilage_pct": 5.0, "freshness_required": "Moderate"},
        "grade_c": {"max_damage_pct": 22.0, "max_spoilage_pct": 12.0, "freshness_required": "Any"},
    },
    "Onion": {
        "category": "Bulbs",
        "requires_cold_storage": False,
        "parameters": ["Dry Skin Integrity", "Bulb Uniformity", "Moisture (%)", "Sprouting / Rot (%)"],
        "grade_a": {"max_damage_pct": 4.0, "max_spoilage_pct": 1.5, "freshness_required": "High"},
        "grade_b": {"max_damage_pct": 9.0, "max_spoilage_pct": 4.0, "freshness_required": "Moderate"},
        "grade_c": {"max_damage_pct": 18.0, "max_spoilage_pct": 9.0, "freshness_required": "Any"},
    },
    "Potato": {
        "category": "Tubers",
        "requires_cold_storage": False,
        "parameters": ["Skin Firmness", "Size Uniformity", "Bruising (%)", "Greening / Rot (%)"],
        "grade_a": {"max_damage_pct": 4.0, "max_spoilage_pct": 1.5, "freshness_required": "High"},
        "grade_b": {"max_damage_pct": 10.0, "max_spoilage_pct": 4.5, "freshness_required": "Moderate"},
        "grade_c": {"max_damage_pct": 20.0, "max_spoilage_pct": 10.0, "freshness_required": "Any"},
    },
}

DEFAULT_CRITERIA = {
    "category": "General Agricultural Produce",
    "requires_cold_storage": False,
    "parameters": ["Overall Condition", "Freshness", "Uniformity", "Visible Damage (%)", "Spoilage (%)"],
    "grade_a": {"max_damage_pct": 3.0, "max_spoilage_pct": 1.5, "freshness_required": "High"},
    "grade_b": {"max_damage_pct": 9.0, "max_spoilage_pct": 4.5, "freshness_required": "Moderate"},
    "grade_c": {"max_damage_pct": 20.0, "max_spoilage_pct": 10.0, "freshness_required": "Any"},
}

TRACKING_STAGES: List[Tuple[str, str, str]] = [
    ("PRODUCE_LISTED", "Produce Listed", "Farmer submits surplus produce listing"),
    ("COLLECTION_SCHEDULED", "Collection Scheduled", "Collection hub slot or pickup assigned"),
    ("COLLECTED", "Collected at Hub", "Produce received and weighed at collection hub"),
    ("QUALITY_INSPECTION", "Quality Inspection", "Hub inspector examines freshness, condition and damage"),
    ("GRADING_COMPLETED", "Grading Completed", "Commodity-specific quality grade assigned"),
    ("BUYER_REVIEW", "Buyer Review", "Buyer reviews quality report and offer details"),
    ("BUYER_DECISION", "Accepted / Declined", "Buyer accepts or declines consignment"),
    ("READY_FOR_DISPATCH", "Ready for Dispatch", "Consignment packed and staged for transport"),
    ("IN_TRANSIT", "In Transit", "Shipment en route to destination buyer"),
    ("DELIVERED", "Delivered", "Consignment arrived at buyer destination"),
    ("FINAL_QUALITY_CONFIRMATION", "Final Quality Confirmation", "Buyer confirms condition on receipt"),
    ("PAYMENT_PROCESSING", "Payment Processing", "UPI or bank payment order initiated"),
    ("PAYMENT_COMPLETED", "Payment Completed", "Verified payment settled and receipt issued"),
]


def get_criteria_for_commodity(commodity: str) -> Dict[str, Any]:
    norm = normalize_commodity(commodity)
    return {"commodity": norm, **QUALITY_CRITERIA_BY_COMMODITY.get(norm, DEFAULT_CRITERIA)}


def evaluate_grade_from_criteria(
    commodity: str,
    visible_damage_pct: float,
    spoilage_pct: float,
    freshness: str,
    requested_grade: Optional[str] = None,
) -> Tuple[str, str, Dict[str, Any]]:
    """
    Evaluate Grade A / B / C / REJECTED using commodity-specific thresholds.
    Returns (assigned_grade, inspection_status, criteria_snapshot).
    """
    criteria = get_criteria_for_commodity(commodity)
    fresh_low = freshness.strip().lower() in ("poor", "wilted", "stale", "spoiled")

    if requested_grade == "REJECTED" or fresh_low:
        return "REJECTED", "REJECTED", criteria

    a_cfg = criteria["grade_a"]
    b_cfg = criteria["grade_b"]
    c_cfg = criteria["grade_c"]

    if visible_damage_pct <= a_cfg["max_damage_pct"] and spoilage_pct <= a_cfg["max_spoilage_pct"]:
        auto_grade = "A"
    elif visible_damage_pct <= b_cfg["max_damage_pct"] and spoilage_pct <= b_cfg["max_spoilage_pct"]:
        auto_grade = "B"
    elif visible_damage_pct <= c_cfg["max_damage_pct"] and spoilage_pct <= c_cfg["max_spoilage_pct"]:
        auto_grade = "C"
    else:
        return "REJECTED", "REJECTED", criteria

    final_grade = requested_grade if requested_grade in ("A", "B", "C") else auto_grade
    return final_grade, "PASSED", criteria


def recommend_hubs(
    hubs: List[Dict[str, Any]],
    origin_lat: float,
    origin_lng: float,
    commodity: str,
    quantity_kg: float,
) -> Dict[str, Any]:
    """
    Rank BeleSiri Hubs considering distance, available capacity, storage, cold-storage need,
    commodity compatibility, and estimated transport cost.
    """
    norm_comm = normalize_commodity(commodity)
    criteria = get_criteria_for_commodity(norm_comm)
    needs_cold = bool(criteria["requires_cold_storage"])
    from engine import (
        AVG_SPEED_KMH,
        BASE_DISPATCH_FEE_INR,
        LOADING_BUFFER_HOURS,
        TRANSPORT_RATE_PER_KM_INR,
        haversine_road_km,
    )

    feasible: List[Dict[str, Any]] = []
    skipped: List[Dict[str, Any]] = []

    for hub in hubs:
        dist_km = haversine_road_km(origin_lat, origin_lng, float(hub["lat"]), float(hub["lng"]))
        travel_hours = round((dist_km / AVG_SPEED_KMH) + LOADING_BUFFER_HOURS, 2)
        est_transport = round(BASE_DISPATCH_FEE_INR + (dist_km * TRANSPORT_RATE_PER_KM_INR), 2)
        avail_cap = float(hub["available_capacity_kg"])
        supported = [c.lower() for c in hub["supported_commodities"]]

        if hub["status"] == "UNAVAILABLE":
            skipped.append({"hub_id": hub["id"], "hub_name": hub["name"], "reason": "Hub temporarily unavailable"})
            continue
        if norm_comm.lower() not in supported and "all" not in supported:
            skipped.append(
                {
                    "hub_id": hub["id"],
                    "hub_name": hub["name"],
                    "reason": f"Does not handle {norm_comm}",
                }
            )
            continue
        if avail_cap < quantity_kg:
            skipped.append(
                {
                    "hub_id": hub["id"],
                    "hub_name": hub["name"],
                    "reason": f"Insufficient capacity ({int(avail_cap)} kg available < {int(quantity_kg)} kg needed)",
                }
            )
            continue

        # Score: prioritize shorter distance, adequate capacity headroom, and cold-storage match
        cold_bonus = 0.0 if (not needs_cold or hub["has_cold_storage"]) else 25.0
        cap_utilization_penalty = (1.0 - (avail_cap / max(float(hub["daily_capacity_kg"]), 1.0))) * 12.0
        score = dist_km + cold_bonus + cap_utilization_penalty

        reasons = [
            f"{dist_km} km away (~{travel_hours}h travel, est. ₹{est_transport} transport)",
            f"{int(avail_cap)} kg capacity open out of {int(hub['daily_capacity_kg'])} kg daily",
        ]
        if hub["has_cold_storage"]:
            reasons.append("Cold storage verified available" if needs_cold else "Cold storage available")
        elif needs_cold:
            reasons.append("Ambient sorting only (cold storage unavailable)")

        feasible.append(
            {
                **hub,
                "distance_km": dist_km,
                "travel_hours": travel_hours,
                "estimated_transport_inr": est_transport,
                "score": round(score, 2),
                "reasons": reasons,
            }
        )

    feasible.sort(key=lambda h: h["score"])
    return {
        "recommended": feasible[0] if feasible else None,
        "alternatives": feasible[1:] if len(feasible) > 1 else [],
        "all_feasible": feasible,
        "unavailable_or_skipped": skipped,
        "cold_storage_preferred": needs_cold,
    }


def compute_order_financials(
    quantity_kg: float,
    price_per_kg: float,
    distance_km: float = 30.0,
    handling_rate_per_kg: float = 0.50,
    commission_pct: float = 0.02,
    other_charges_inr: float = 0.0,
) -> Dict[str, float]:
    """Transparent order financial breakdown with zero hidden charges."""
    from engine import BASE_DISPATCH_FEE_INR, TRANSPORT_RATE_PER_KM_INR

    gross = round(quantity_kg * price_per_kg, 2)
    transport = round(BASE_DISPATCH_FEE_INR + (distance_km * TRANSPORT_RATE_PER_KM_INR), 2)
    handling = round(quantity_kg * handling_rate_per_kg, 2)
    commission = round(gross * commission_pct, 2)
    other = round(other_charges_inr, 2)
    net_payout = round(max(0.0, gross - transport - handling - commission - other), 2)
    return {
        "gross_amount_inr": gross,
        "transport_fee_inr": transport,
        "handling_fee_inr": handling,
        "commission_inr": commission,
        "other_charges_inr": other,
        "net_farmer_payout_inr": net_payout,
    }


def get_payment_secret() -> Tuple[str, bool]:
    """Return (secret, is_live_gateway). Never exposes secrets to frontend."""
    live_secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    if live_secret:
        return live_secret, True
    test_secret = os.getenv("BELESIRI_TEST_WEBHOOK_SECRET", "belesiri_test_mode_hmac_secret")
    return test_secret, False


def generate_payment_signature(gateway_order_id: str, gateway_payment_id: str) -> str:
    secret, _ = get_payment_secret()
    msg = f"{gateway_order_id}|{gateway_payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def verify_payment_signature(
    gateway_order_id: str, gateway_payment_id: str, provided_signature: str
) -> bool:
    expected = generate_payment_signature(gateway_order_id, gateway_payment_id)
    return hmac.compare_digest(expected, provided_signature.strip())
