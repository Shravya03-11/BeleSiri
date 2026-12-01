"""Explainable rule-based matching, risk detection, and net-return optimization engine."""

import math
from typing import Any, Dict, List

from db import ORIGIN_HUBS
from freshness_engine import SEED_CROP_METADATA, resolve_metadata_for_crop
from market_service import normalize_commodity
from models import (
    BuyerAllocation,
    CostBreakdown,
    DisqualifiedBuyer,
    Grade,
    LotSummary,
    MarketRiskSummary,
    OptimizeRequest,
    OptimizeResponse,
    RecommendedPlan,
    RiskLevel,
)

COMMODITY_CONFIG: Dict[str, Dict[str, float]] = {
    "chrysanthemum": {"base_shelf_life_hours": 36.0, "harvest_pack_cost_per_kg": 3.50, "local_mandi_spot_per_kg": 1.0},
    "tomato": {"base_shelf_life_hours": 72.0, "harvest_pack_cost_per_kg": 2.00, "local_mandi_spot_per_kg": 4.5},
    "spinach": {"base_shelf_life_hours": 24.0, "harvest_pack_cost_per_kg": 2.50, "local_mandi_spot_per_kg": 16.5},
    "onion": {"base_shelf_life_hours": 240.0, "harvest_pack_cost_per_kg": 1.50, "local_mandi_spot_per_kg": 15.0},
    "potato": {"base_shelf_life_hours": 300.0, "harvest_pack_cost_per_kg": 1.50, "local_mandi_spot_per_kg": 14.0},
    "marigold": {"base_shelf_life_hours": 48.0, "harvest_pack_cost_per_kg": 2.80, "local_mandi_spot_per_kg": 10.5},
    "jasmine": {"base_shelf_life_hours": 20.0, "harvest_pack_cost_per_kg": 6.00, "local_mandi_spot_per_kg": 44.0},
}

GRADE_SHELF_MULTIPLIER: Dict[Grade, float] = {Grade.A: 1.00, Grade.B: 0.70, Grade.C: 0.45}
GRADE_PRICE_MULTIPLIER: Dict[Grade, float] = {Grade.A: 1.00, Grade.B: 0.88, Grade.C: 0.65}

ROAD_TORTUOSITY = 1.28
AVG_SPEED_KMH = 35.0
LOADING_BUFFER_HOURS = 0.5
BASE_DISPATCH_FEE_INR = 300.0
TRANSPORT_RATE_PER_KM_INR = 18.0


def haversine_road_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Estimate road distance in km using Haversine * 1.28 road tortuosity factor."""
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    km = 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(km * ROAD_TORTUOSITY, 2)


def evaluate_market_price_risk(row: Dict[str, Any]) -> MarketRiskSummary:
    """Compute transparent crash-risk indicator from a market_prices observation."""
    comm_key = normalize_commodity(row["commodity"]).lower()
    cfg = COMMODITY_CONFIG.get(comm_key, COMMODITY_CONFIG["chrysanthemum"])

    spot = float(row["modal_price_per_kg"])
    prev = float(row["prev_modal_price_per_kg"] or spot)
    arrivals_today = float(row["arrivals_tons"] or 0.0)
    avg_arrivals = float(row["avg_arrivals_tons"] or 0.0)
    demand_idx = float(row["demand_index"] or 0.5)

    price_drop_pct = max(0.0, ((prev - spot) / prev) * 100.0) if prev > 0 else 0.0
    surge_ratio = (arrivals_today / avg_arrivals) if avg_arrivals > 0 else 1.0

    raw_score = (
        0.45 * price_drop_pct
        + 30.0 * max(0.0, surge_ratio - 1.0)
        + 25.0 * (1.0 - demand_idx)
    )
    risk_score = round(max(0.0, min(100.0, raw_score)), 1)

    harvest_cost = cfg["harvest_pack_cost_per_kg"]
    mandi_net = round(spot - harvest_cost, 2)

    if risk_score >= 70.0 or spot <= harvest_cost + 0.5:
        risk_level = RiskLevel.CRASH_ALERT
        advisory = (
            f"Local demand is saturated: modal price ₹{spot:.2f}/kg minus ₹{harvest_cost:.2f}/kg "
            f"harvest/pack cost leaves {mandi_net:+.2f}/kg. Consider alternative buyers."
        )
    elif risk_score >= 40.0:
        risk_level = RiskLevel.ELEVATED_RISK
        advisory = "Prices are softening with elevated arrivals. Compare alternative regional buyers."
    else:
        risk_level = RiskLevel.NORMAL
        advisory = "Market arrivals and demand are balanced. Standard wholesale dispatch is viable."

    return MarketRiskSummary(
        hub_name=row["market_name"],
        district=row["district"],
        commodity=row["commodity"],
        spot_price_per_kg=spot,
        avg_7d_price_per_kg=prev,
        min_price_per_kg=float(row["min_price_per_kg"]),
        max_price_per_kg=float(row["max_price_per_kg"]),
        price_drop_pct=round(price_drop_pct, 1),
        arrivals_today_tons=arrivals_today,
        avg_7d_arrivals_tons=avg_arrivals,
        arrival_surge_ratio=round(surge_ratio, 2),
        demand_index=demand_idx,
        harvest_cost_per_kg=harvest_cost,
        estimated_mandi_net_per_kg=mandi_net,
        risk_score=risk_score,
        risk_level=risk_level,
        advisory=advisory,
        price_date=row["price_date"],
        source=row["source"],
        source_type=row["source_type"],
        last_updated=row["last_updated"],
    )


def optimize_rescue(req: OptimizeRequest, buyers: List[Dict[str, Any]]) -> OptimizeResponse:
    """
    Explainable rule-based matching & net-return optimizer:
      Gross Value = Quantity * Buyer Offer/kg
      Net Return = Gross Value - Transport Cost - Handling Cost - Commission (- Spoilage)
    """
    comm_key = normalize_commodity(req.commodity).lower()
    crop_meta = resolve_metadata_for_crop(req.commodity, SEED_CROP_METADATA)
    cfg = COMMODITY_CONFIG.get(
        comm_key,
        {
            "base_shelf_life_hours": float(crop_meta.get("ambient_max_hours", 72.0)),
            "harvest_pack_cost_per_kg": 2.0,
            "local_mandi_spot_per_kg": 8.0,
        },
    )
    origin = ORIGIN_HUBS.get(req.origin_hub, ORIGIN_HUBS["Chikkaballapur"])
    origin_lat, origin_lng = float(origin["lat"]), float(origin["lng"])

    if req.remaining_freshness_override_hours is not None:
        rem_shelf_life = max(0.0, float(req.remaining_freshness_override_hours) - req.extra_delay_hours)
    else:
        rem_shelf_life = max(
            0.0,
            (cfg["base_shelf_life_hours"] * GRADE_SHELF_MULTIPLIER[req.grade])
            - req.hours_since_harvest
            - req.extra_delay_hours,
        )

    local_mandi_net_per_kg = round(cfg["local_mandi_spot_per_kg"] - cfg["harvest_pack_cost_per_kg"], 2)
    local_mandi_total_net = round(local_mandi_net_per_kg * req.quantity_kg, 2)

    viable: List[BuyerAllocation] = []
    disqualified: List[DisqualifiedBuyer] = []

    for buyer in buyers:
        b_id = int(buyer["id"])
        if b_id in req.rejected_buyer_ids:
            disqualified.append(
                DisqualifiedBuyer(
                    buyer_id=b_id,
                    buyer_name=buyer["name"],
                    buyer_type=buyer["buyer_type"],
                    reason="Excluded (Buyer rejected or unavailable)",
                )
            )
            continue

        if req.grade.value not in buyer["accepted_grades"]:
            disqualified.append(
                DisqualifiedBuyer(
                    buyer_id=b_id,
                    buyer_name=buyer["name"],
                    buyer_type=buyer["buyer_type"],
                    reason=f"Grade {req.grade.value} not accepted (accepts {', '.join(buyer['accepted_grades'])})",
                )
            )
            continue

        cap_kg = float(buyer["available_capacity_kg"])
        if cap_kg <= 0:
            disqualified.append(
                DisqualifiedBuyer(
                    buyer_id=b_id,
                    buyer_name=buyer["name"],
                    buyer_type=buyer["buyer_type"],
                    reason="Zero remaining capacity today",
                )
            )
            continue

        dist_km = haversine_road_km(origin_lat, origin_lng, float(buyer["lat"]), float(buyer["lng"]))
        transit_hours = round((dist_km / AVG_SPEED_KMH) + LOADING_BUFFER_HOURS, 2)
        residual_after_transit = rem_shelf_life - transit_hours

        if residual_after_transit < float(buyer["min_residual_hours"]):
            disqualified.append(
                DisqualifiedBuyer(
                    buyer_id=b_id,
                    buyer_name=buyer["name"],
                    buyer_type=buyer["buyer_type"],
                    reason=(
                        f"Insufficient remaining usability ({residual_after_transit:.1f}h on arrival "
                        f"< {buyer['min_residual_hours']:.1f}h required)"
                    ),
                )
            )
            continue

        alloc_kg = min(req.quantity_kg, cap_kg)
        gross_offer = float(buyer["offer_price_per_kg"])
        if not buyer.get("flat_grade_pricing"):
            gross_offer *= GRADE_PRICE_MULTIPLIER[req.grade]
        gross_offer = round(gross_offer, 2)
        gross_value_total = round(gross_offer * alloc_kg, 2)

        transport_total = round(BASE_DISPATCH_FEE_INR + (dist_km * TRANSPORT_RATE_PER_KM_INR), 2)
        transport_per_kg = round(transport_total / alloc_kg, 2)

        handling_per_kg = round(float(buyer["handling_cost_per_kg"]), 2)
        handling_total = round(handling_per_kg * alloc_kg, 2)

        commission_pct = float(buyer.get("commission_pct", 0.02))
        commission_per_kg = round(gross_offer * commission_pct, 2)
        commission_total = round(commission_per_kg * alloc_kg, 2)

        spoilage_rate = min(
            0.35,
            (transit_hours / max(rem_shelf_life, 0.5)) * float(buyer["spoilage_sensitivity"]),
        )
        spoilage_per_kg = round(gross_offer * spoilage_rate, 2)

        net_per_kg = round(
            gross_offer - transport_per_kg - handling_per_kg - commission_per_kg - spoilage_per_kg,
            2,
        )

        if net_per_kg <= 0:
            disqualified.append(
                DisqualifiedBuyer(
                    buyer_id=b_id,
                    buyer_name=buyer["name"],
                    buyer_type=buyer["buyer_type"],
                    reason=f"Economically unviable (Net ₹{net_per_kg:.2f}/kg after transport & handling)",
                )
            )
            continue

        total_net = round(net_per_kg * alloc_kg, 2)
        mandi_baseline_for_alloc = round(local_mandi_net_per_kg * alloc_kg, 2)
        recovery_vs_mandi = round(total_net - mandi_baseline_for_alloc, 2)

        urgency_label = (
            "Urgent dispatch priority"
            if residual_after_transit < 10.0
            else "Safe shelf-life margin"
        )
        reasons = [
            f"Accepts Grade {req.grade.value} ({buyer['buyer_type']})",
            f"{dist_km} km from {req.origin_hub} (~{transit_hours}h transit)",
            f"{urgency_label}: {residual_after_transit:.1f}h estimated usable window left on arrival ({crop_meta['perishability_tier']})",
            f"Capacity {int(cap_kg)} kg covers {int(alloc_kg)} kg lot",
            f"Est. net ₹{net_per_kg}/kg after ₹{transport_per_kg}/kg transport, ₹{handling_per_kg}/kg handling & {int(commission_pct * 100)}% commission",
        ]

        viable.append(
            BuyerAllocation(
                buyer_id=b_id,
                buyer_name=buyer["name"],
                buyer_type=buyer["buyer_type"],
                hub_name=buyer["hub_name"],
                district=buyer.get("district") or buyer["hub_name"],
                phone=buyer["phone_sim"],
                allocated_kg=alloc_kg,
                available_capacity_kg=cap_kg,
                distance_km=dist_km,
                transit_hours=transit_hours,
                breakdown=CostBreakdown(
                    gross_offer_per_kg=gross_offer,
                    gross_value_total=gross_value_total,
                    transport_per_kg=transport_per_kg,
                    transport_total=transport_total,
                    handling_per_kg=handling_per_kg,
                    handling_total=handling_total,
                    commission_per_kg=commission_per_kg,
                    commission_total=commission_total,
                    spoilage_loss_per_kg=spoilage_per_kg,
                    net_return_per_kg=net_per_kg,
                ),
                total_net_return=total_net,
                recovery_vs_mandi=recovery_vs_mandi,
                reasons=reasons,
                is_demo=bool(buyer.get("is_demo", 1)),
            )
        )

    viable.sort(key=lambda b: (-b.total_net_return, b.transit_hours))
    primary = viable[0] if viable else None

    # Optional split allocation if top buyer capacity < requested quantity
    split_allocations: List[BuyerAllocation] = []
    if primary and primary.allocated_kg < req.quantity_kg and len(viable) > 1:
        split_allocations = [primary, viable[1]]

    plan = RecommendedPlan(
        primary=primary,
        split_allocations=split_allocations,
        zero_dump_salvage_mode=primary is None,
        total_allocated_kg=primary.allocated_kg if primary else 0.0,
        total_net_return=primary.total_net_return if primary else 0.0,
        total_recovery_vs_mandi=primary.recovery_vs_mandi if primary else 0.0,
    )

    return OptimizeResponse(
        lot_summary=LotSummary(
            commodity=req.commodity,
            origin_hub=req.origin_hub,
            quantity_kg=req.quantity_kg,
            grade=req.grade,
            remaining_shelf_life_hours=round(rem_shelf_life, 1),
            local_mandi_net_per_kg=local_mandi_net_per_kg,
            local_mandi_total_net=local_mandi_total_net,
        ),
        recommended_plan=plan,
        ranked_alternatives=viable,
        disqualified_buyers=disqualified,
    )
