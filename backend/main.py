"""FastAPI backend for BeleSiri agricultural surplus management, Market Intelligence & Market Watch."""

import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from db import (
    ORIGIN_HUBS,
    fetch_buyer_requirements,
    fetch_buyers,
    fetch_commodities,
    fetch_farmer_listings,
    fetch_farmers,
    fetch_impact_summary,
    fetch_market_alerts,
    fetch_market_prices,
    fetch_notifications,
    fetch_offers,
    fetch_orders,
    fetch_price_history,
    get_language_preference,
    get_market_watch_preferences,
    init_db,
    insert_buyer,
    insert_buyer_requirement,
    insert_commodity,
    insert_farmer,
    insert_farmer_listing,
    insert_offer,
    mark_market_alert_read,
    mark_notification_read,
    remove_farmer_listing,
    run_and_store_market_watch,
    save_market_watch_preferences,
    set_language_preference,
    set_listing_status,
    set_offer_status,
    set_order_status,
    upsert_market_prices,
)
from engine import (
    AVG_SPEED_KMH,
    BASE_DISPATCH_FEE_INR,
    TRANSPORT_RATE_PER_KM_INR,
    evaluate_market_price_risk,
    haversine_road_km,
    optimize_rescue,
)
from market_service import fetch_agmarknet_records, normalize_commodity, parse_market_csv
from models import (
    BuyerCreate,
    BuyerOut,
    BuyerRequirementCreate,
    BuyerRequirementOut,
    CommodityCreate,
    CommodityOut,
    FarmerCreate,
    FarmerListingCreate,
    FarmerListingOut,
    FarmerOut,
    Grade,
    ImpactMetrics,
    LanguagePreferenceIn,
    MarketCompareResponse,
    MarketCsvImportRequest,
    MarketPriceOut,
    MarketRiskResponse,
    MarketTrendResponse,
    MarketWatchAlertOut,
    MarketWatchPreferencesIn,
    MarketWatchPreferencesOut,
    MarketWatchStatusOut,
    MatchedListingOut,
    NotificationOut,
    OfferCreate,
    OfferOut,
    OptimizeRequest,
    OptimizeResponse,
    OrderOut,
    PriceHistoryPoint,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="BeleSiri API",
    version="1.2.0",
    description="BeleSiri Agricultural Market Intelligence, Crash Watch & Surplus Rescue API",
    lifespan=lifespan,
)

cors_origins_env = os.getenv(
    "BELESIRI_CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://localhost",
)
allowed_origins = [o.strip() for o in cors_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "belesiri-api",
        "version": "1.2.0",
        "agmarknet_configured": bool(os.getenv("DATA_GOV_API_KEY", "").strip()),
    }


@app.get("/api/locations", response_model=List[str])
def get_locations():
    return list(ORIGIN_HUBS.keys())


# --- Dynamic Commodity Catalogue ---


@app.get("/api/commodities", response_model=List[CommodityOut])
def get_commodities(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
):
    return [CommodityOut(**c) for c in fetch_commodities(search=search, category=category)]


@app.post("/api/commodities", response_model=CommodityOut, status_code=201)
def create_commodity(payload: CommodityCreate):
    return CommodityOut(**insert_commodity(payload.model_dump()))


# --- Market Prices, Trends, Comparison & Discovery ---


@app.get("/api/market-prices", response_model=List[MarketPriceOut])
def get_market_prices(
    commodity: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
):
    rows = fetch_market_prices(commodity=commodity, district=district)
    out: List[MarketPriceOut] = []
    for r in rows:
        modal = float(r["modal_price_per_kg"])
        prev = float(r["prev_modal_price_per_kg"] or modal)
        change_pct = round(((modal - prev) / prev) * 100.0, 1) if prev > 0 else 0.0
        trend = "DOWN" if change_pct <= -5 else "UP" if change_pct >= 5 else "STABLE"
        out.append(
            MarketPriceOut(
                id=r["id"],
                commodity=r["commodity"],
                market_name=r["market_name"],
                district=r["district"],
                state=r["state"],
                min_price_per_kg=r["min_price_per_kg"],
                max_price_per_kg=r["max_price_per_kg"],
                modal_price_per_kg=modal,
                prev_modal_price_per_kg=prev,
                price_change_pct=change_pct,
                trend=trend,
                price_date=r["price_date"],
                arrivals_tons=r["arrivals_tons"],
                avg_arrivals_tons=r["avg_arrivals_tons"],
                demand_index=r["demand_index"],
                source=r["source"],
                source_type=r["source_type"],
                last_updated=r["last_updated"],
            )
        )
    return out


@app.get("/api/market-prices/trends", response_model=MarketTrendResponse)
def get_market_price_trends(
    commodity: str = Query(default="Tomato"),
    market: Optional[str] = Query(default=None),
    days: int = Query(default=30, ge=1, le=365),
):
    norm_comm = normalize_commodity(commodity)
    all_for_comm = fetch_price_history(commodity=norm_comm, days=365)
    available_markets = sorted({r["market_name"] for r in all_for_comm})

    chosen_market = market if (market and market in available_markets) else (available_markets[0] if available_markets else "All Markets")
    filtered = fetch_price_history(
        commodity=norm_comm,
        market_name=None if chosen_market == "All Markets" else chosen_market,
        days=days,
    )

    if not filtered:
        return MarketTrendResponse(
            commodity=norm_comm,
            market_name=chosen_market,
            days=days,
            data_available=False,
            unit="₹/kg",
            data_status="unavailable",
            source="No verified or demonstration records found",
            last_updated=datetime.now(timezone.utc).isoformat(),
            trend_direction="UNAVAILABLE",
            available_markets=available_markets,
            series=[],
        )

    latest = filtered[-1]
    first = filtered[0]
    prev = filtered[-2] if len(filtered) >= 2 else first
    latest_modal = float(latest["modal_price_per_kg"])
    prev_modal = float(prev["modal_price_per_kg"])
    base_modal = float(first["modal_price_per_kg"])
    avg_period = round(sum(float(r["modal_price_per_kg"]) for r in filtered) / len(filtered), 2)
    change_pct = round(((latest_modal - base_modal) / base_modal) * 100.0, 1) if base_modal > 0 else 0.0
    trend_dir = "DOWN" if change_pct <= -4 else "UP" if change_pct >= 4 else "STABLE"

    source_type = latest["source_type"]
    data_status = (
        "live"
        if source_type == "verified_agmarknet" and not latest.get("is_delayed")
        else "delayed"
        if latest.get("is_delayed")
        else "csv_import"
        if source_type == "csv_import"
        else "demonstration"
    )

    return MarketTrendResponse(
        commodity=norm_comm,
        market_name=chosen_market,
        days=days,
        data_available=True,
        unit="₹/kg",
        data_status=data_status,
        source=latest["source"],
        last_updated=latest["last_updated"],
        latest_modal=latest_modal,
        previous_modal=prev_modal,
        avg_period=avg_period,
        change_pct=change_pct,
        trend_direction=trend_dir,
        available_markets=available_markets,
        series=[
            PriceHistoryPoint(
                price_date=r["price_date"],
                market_name=r["market_name"],
                district=r["district"],
                min_price_per_kg=r["min_price_per_kg"],
                max_price_per_kg=r["max_price_per_kg"],
                modal_price_per_kg=r["modal_price_per_kg"],
                arrivals_tons=r["arrivals_tons"],
                source=r["source"],
                source_type=r["source_type"],
                is_delayed=bool(r.get("is_delayed", 0)),
            )
            for r in filtered
        ],
    )


@app.get("/api/market-prices/compare", response_model=MarketCompareResponse)
def compare_market_prices(
    commodities: str = Query(default="Tomato,Spinach"),
    days: int = Query(default=14, ge=1, le=365),
):
    comm_list = [normalize_commodity(c) for c in commodities.split(",") if c.strip()][:4]
    date_map: Dict[str, Dict[str, Any]] = {}
    market_bars: List[Dict[str, Any]] = []

    for comm in comm_list:
        hist = fetch_price_history(commodity=comm, days=days)
        # Average across markets by date for clean commodity-vs-commodity comparison
        by_date: Dict[str, List[float]] = {}
        latest_by_mkt: Dict[str, Dict[str, Any]] = {}
        for row in hist:
            by_date.setdefault(row["price_date"], []).append(float(row["modal_price_per_kg"]))
            latest_by_mkt[row["market_name"]] = row

        for p_date, vals in by_date.items():
            entry = date_map.setdefault(p_date, {"price_date": p_date})
            entry[comm] = round(sum(vals) / len(vals), 2)

        for mkt_name, row in latest_by_mkt.items():
            market_bars.append(
                {
                    "commodity": comm,
                    "market_name": mkt_name,
                    "district": row["district"],
                    "modal_price_per_kg": row["modal_price_per_kg"],
                    "arrivals_tons": row["arrivals_tons"],
                    "source_type": row["source_type"],
                }
            )

    series = [date_map[k] for k in sorted(date_map.keys())]
    return MarketCompareResponse(
        commodities=comm_list,
        days=days,
        unit="₹/kg",
        data_status="demonstration",
        series=series,
        market_comparison=market_bars,
    )


@app.post("/api/market-prices/sync")
def sync_agmarknet(commodity: Optional[str] = Query(default=None)):
    records, message = fetch_agmarknet_records(commodity=commodity)
    inserted = upsert_market_prices(records) if records else 0
    if inserted > 0:
        run_and_store_market_watch()
    return {"synced_count": inserted, "message": message}


@app.post("/api/market-prices/import-csv")
def import_market_csv(payload: MarketCsvImportRequest):
    rows = parse_market_csv(payload.csv_text)
    if not rows:
        raise HTTPException(status_code=400, detail="No valid market price rows found in CSV.")
    count = upsert_market_prices(rows)
    run_and_store_market_watch()
    return {"imported_count": count, "source_type": "csv_import"}


@app.get("/api/market-risk", response_model=MarketRiskResponse)
def get_market_risk(commodity: str = Query(default="chrysanthemum")):
    rows = fetch_market_prices(commodity=commodity)
    hubs = [evaluate_market_price_risk(r) for r in rows]
    has_live = any(h.source_type == "verified_agmarknet" for h in hubs)
    return MarketRiskResponse(
        commodity=normalize_commodity(commodity),
        data_source="AGMARKNET Verified Feed" if has_live else "Demonstration Seed (Simulated Data)",
        hubs=hubs,
    )


@app.get("/api/discovery")
def get_agricultural_discovery():
    """Return agricultural market discovery insights strictly from stored records."""
    prices = fetch_market_prices()
    buyers = fetch_buyers()
    listings = fetch_farmer_listings(include_sold=False)

    enriched = []
    for p in prices:
        modal = float(p["modal_price_per_kg"])
        prev = float(p["prev_modal_price_per_kg"] or modal)
        chg = round(((modal - prev) / prev) * 100.0, 1) if prev > 0 else 0.0
        avg_arr = float(p["avg_arrivals_tons"] or 0.0)
        arr = float(p["arrivals_tons"] or 0.0)
        arr_ratio = round(arr / avg_arr, 2) if avg_arr > 0 else 1.0
        enriched.append(
            {
                "commodity": p["commodity"],
                "market_name": p["market_name"],
                "district": p["district"],
                "modal_price_per_kg": modal,
                "change_pct": chg,
                "arrivals_tons": arr,
                "arrival_ratio": arr_ratio,
                "source_type": p["source_type"],
                "price_date": p["price_date"],
            }
        )

    declining = sorted([x for x in enriched if x["change_pct"] < 0], key=lambda x: x["change_pct"])[:6]
    rising = sorted([x for x in enriched if x["change_pct"] > 0], key=lambda x: -x["change_pct"])[:6]
    high_arrivals = sorted([x for x in enriched if x["arrival_ratio"] >= 1.15], key=lambda x: -x["arrival_ratio"])[:6]

    # Better alternative markets (largest price spread across markets for same commodity)
    by_comm: Dict[str, List[Dict[str, Any]]] = {}
    for item in enriched:
        by_comm.setdefault(item["commodity"], []).append(item)

    better_markets = []
    for comm, rows in by_comm.items():
        if len(rows) >= 2:
            rows_sorted = sorted(rows, key=lambda r: r["modal_price_per_kg"])
            low, high = rows_sorted[0], rows_sorted[-1]
            if high["modal_price_per_kg"] > low["modal_price_per_kg"]:
                better_markets.append(
                    {
                        "commodity": comm,
                        "low_market": low["market_name"],
                        "low_price": low["modal_price_per_kg"],
                        "best_market": high["market_name"],
                        "best_price": high["modal_price_per_kg"],
                        "spread_per_kg": round(high["modal_price_per_kg"] - low["modal_price_per_kg"], 2),
                    }
                )
    better_markets.sort(key=lambda x: -x["spread_per_kg"])

    buyer_opportunities = [
        {
            "buyer_name": b["name"],
            "buyer_type": b["buyer_type"],
            "hub_name": b["hub_name"],
            "commodity": b["commodity"].title(),
            "offer_price_per_kg": b["offer_price_per_kg"],
            "available_capacity_kg": b["available_capacity_kg"],
            "is_demo": bool(b.get("is_demo", 1)),
        }
        for b in buyers[:8]
    ]

    return {
        "popular_commodities": enriched[:8],
        "declining_prices": declining,
        "rising_prices": rising,
        "high_arrivals": high_arrivals,
        "better_markets": better_markets[:6],
        "buyer_opportunities": buyer_opportunities,
        "active_listing_count": len(listings),
        "data_label": "Demonstration Market Records (Simulated unless synced via AGMARKNET/CSV)",
    }


# --- BeleSiri Market Watch ---


@app.get("/api/market-watch/alerts", response_model=List[MarketWatchAlertOut])
def get_market_watch_alerts(
    unread_only: bool = Query(default=False),
    commodity: Optional[str] = Query(default=None),
):
    rows = fetch_market_alerts(include_read=not unread_only, commodity=commodity)
    return [
        MarketWatchAlertOut(
            **{**r, "is_read": bool(r["is_read"]), "is_demo_threshold": bool(r["is_demo_threshold"])}
        )
        for r in rows
    ]


@app.get("/api/market-watch/history", response_model=List[MarketWatchAlertOut])
def get_market_watch_history():
    rows = fetch_market_alerts(include_read=True)
    return [
        MarketWatchAlertOut(
            **{**r, "is_read": bool(r["is_read"]), "is_demo_threshold": bool(r["is_demo_threshold"])}
        )
        for r in rows
    ]


@app.patch("/api/market-watch/alerts/{alert_id}/read")
def read_market_watch_alert(alert_id: int):
    if not mark_market_alert_read(alert_id):
        raise HTTPException(status_code=404, detail="Alert not found")
    return {"read": True, "id": alert_id}


@app.get("/api/market-watch/preferences", response_model=MarketWatchPreferencesOut)
def read_market_watch_prefs():
    return MarketWatchPreferencesOut(**get_market_watch_preferences("default"))


@app.post("/api/market-watch/preferences", response_model=MarketWatchPreferencesOut)
def update_market_watch_prefs(payload: MarketWatchPreferencesIn):
    saved = save_market_watch_preferences(payload.model_dump(), "default")
    run_and_store_market_watch()
    return MarketWatchPreferencesOut(**saved)


@app.post("/api/market-watch/evaluate", response_model=List[MarketWatchAlertOut])
def evaluate_market_watch():
    rows = run_and_store_market_watch()
    return [
        MarketWatchAlertOut(
            **{**r, "is_read": bool(r["is_read"]), "is_demo_threshold": bool(r["is_demo_threshold"])}
        )
        for r in rows
    ]


@app.get("/api/market-watch/status", response_model=MarketWatchStatusOut)
def get_market_watch_status():
    alerts = fetch_market_alerts(include_read=True)
    prefs = get_market_watch_preferences("default")
    last_eval = alerts[0]["evaluated_at"] if alerts else datetime.now(timezone.utc).isoformat()
    return MarketWatchStatusOut(
        engine_active=True,
        last_evaluated_at=last_eval,
        active_alert_count=len(alerts),
        critical_count=sum(1 for a in alerts if a["severity"] == "CRITICAL"),
        significant_count=sum(1 for a in alerts if a["severity"] == "SIGNIFICANT"),
        watch_count=sum(1 for a in alerts if a["severity"] == "WATCH"),
        unread_count=sum(1 for a in alerts if not a["is_read"]),
        agmarknet_configured=bool(os.getenv("DATA_GOV_API_KEY", "").strip()),
        thresholds={
            "watch_pct": float(prefs["watch_pct"]),
            "significant_pct": float(prefs["significant_pct"]),
            "critical_pct": float(prefs["critical_pct"]),
        },
        threshold_note="Configurable demonstration thresholds — not official government classifications.",
    )


# --- Farmers, Buyers, Listings, Matching, Offers, Orders ---


@app.get("/api/farmers", response_model=List[FarmerOut])
def list_farmers():
    return [FarmerOut(**r) for r in fetch_farmers()]


@app.post("/api/farmers", response_model=FarmerOut, status_code=201)
def register_farmer(payload: FarmerCreate):
    row = insert_farmer(payload.model_dump())
    return FarmerOut(**row)


@app.get("/api/buyers", response_model=List[BuyerOut])
def list_buyers(commodity: Optional[str] = Query(default=None)):
    rows = fetch_buyers(commodity=normalize_commodity(commodity).lower() if commodity else None)
    return [
        BuyerOut(
            id=r["id"],
            name=r["name"],
            buyer_type=r["buyer_type"],
            hub_name=r["hub_name"],
            district=r.get("district") or r["hub_name"],
            phone=r["phone_sim"],
            commodity=r["commodity"],
            accepted_grades=r["accepted_grades"],
            offer_price_per_kg=r["offer_price_per_kg"],
            available_capacity_kg=r["available_capacity_kg"],
            handling_cost_per_kg=r["handling_cost_per_kg"],
            commission_pct=r.get("commission_pct", 0.02),
            is_demo=bool(r.get("is_demo", 1)),
        )
        for r in rows
    ]


@app.post("/api/buyers", response_model=BuyerOut, status_code=201)
def register_buyer(payload: BuyerCreate):
    data = payload.model_dump()
    data["accepted_grades"] = [g.value for g in payload.accepted_grades]
    r = insert_buyer(data)
    return BuyerOut(
        id=r["id"],
        name=r["name"],
        buyer_type=r["buyer_type"],
        hub_name=r["hub_name"],
        district=r.get("district") or r["hub_name"],
        phone=r["phone_sim"],
        commodity=r["commodity"],
        accepted_grades=r["accepted_grades"],
        offer_price_per_kg=r["offer_price_per_kg"],
        available_capacity_kg=r["available_capacity_kg"],
        handling_cost_per_kg=r["handling_cost_per_kg"],
        commission_pct=r.get("commission_pct", 0.02),
        is_demo=bool(r.get("is_demo", 0)),
    )


def _to_listing_out(row: dict, buyer_coords: Optional[dict] = None) -> FarmerListingOut:
    dist_km: Optional[float] = None
    travel_hours: Optional[float] = None
    if buyer_coords:
        dist_km = haversine_road_km(buyer_coords["lat"], buyer_coords["lng"], row["lat"], row["lng"])
        travel_hours = round(dist_km / AVG_SPEED_KMH, 1)
    is_demo = bool(row["is_demo"])
    return FarmerListingOut(
        id=row["id"],
        farmer_name=row["farmer_name"],
        farmer_phone=row["farmer_phone"],
        crop_name=row["crop_name"],
        normalized_commodity=row.get("normalized_commodity") or normalize_commodity(row["crop_name"]),
        quantity_kg=row["quantity_kg"],
        grade=Grade(row["grade"]),
        asking_rate_per_kg=row["asking_rate_per_kg"],
        location_name=row["location_name"],
        district=row.get("district") or row["location_name"],
        village_note=row.get("village_note") or "",
        harvest_date=row.get("harvest_date") or str(row["created_at"])[:10],
        lat=row["lat"],
        lng=row["lng"],
        hours_since_harvest=row["hours_since_harvest"],
        storage_note=row.get("storage_note") or "",
        photo_data_url=row.get("photo_data_url") or "",
        is_demo=is_demo,
        data_source="simulated_demo" if is_demo else "farmer_submitted",
        status=row["status"],
        created_at=str(row["created_at"]),
        distance_km=dist_km,
        estimated_travel_hours=travel_hours,
    )


@app.get("/api/listings", response_model=List[FarmerListingOut])
def list_farmer_harvests(
    buyer_location: Optional[str] = Query(default=None),
    crop: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    grade: Optional[Grade] = Query(default=None),
    max_price: Optional[float] = Query(default=None, gt=0),
    max_distance_km: Optional[float] = Query(default=None, gt=0),
    include_sold: bool = Query(default=True),
):
    rows = fetch_farmer_listings(include_sold=include_sold)
    buyer_coords = ORIGIN_HUBS.get(buyer_location) if buyer_location else None
    crop_filter = crop.strip().lower() if crop else ""
    district_filter = district.strip().lower() if district else ""

    results: List[FarmerListingOut] = []
    for row in rows:
        if crop_filter and crop_filter not in row["crop_name"].lower() and crop_filter not in (row.get("normalized_commodity") or "").lower():
            continue
        if district_filter and district_filter != (row.get("district") or row["location_name"]).lower():
            continue
        if grade and row["grade"] != grade.value:
            continue
        if max_price is not None and float(row["asking_rate_per_kg"]) > max_price:
            continue

        item = _to_listing_out(row, buyer_coords)
        if max_distance_km is not None and item.distance_km is not None and item.distance_km > max_distance_km:
            continue
        results.append(item)

    if buyer_coords:
        results.sort(key=lambda item: (item.status != "AVAILABLE", item.distance_km or 9999.0))
    return results


@app.post("/api/listings", response_model=FarmerListingOut, status_code=201)
def create_farmer_harvest(payload: FarmerListingCreate):
    data = payload.model_dump()
    data["grade"] = payload.grade.value
    row = insert_farmer_listing(data)
    return _to_listing_out(row)


@app.patch("/api/listings/{listing_id}/status", response_model=FarmerListingOut)
def toggle_listing_status(listing_id: int, status: str = Query(pattern="^(AVAILABLE|SOLD)$")):
    row = set_listing_status(listing_id, status)
    if not row:
        raise HTTPException(status_code=404, detail="Listing not found")
    return _to_listing_out(row)


@app.delete("/api/listings/{listing_id}")
def delete_listing(listing_id: int):
    if not remove_farmer_listing(listing_id):
        raise HTTPException(status_code=404, detail="Listing not found")
    return {"deleted": True, "id": listing_id}


GRADE_RANK = {"A": 3, "B": 2, "C": 1}


@app.get("/api/buyer-requirements", response_model=List[BuyerRequirementOut])
def get_buyer_requirements():
    rows = fetch_buyer_requirements()
    return [
        BuyerRequirementOut(
            id=r["id"],
            buyer_name=r["buyer_name"],
            buyer_category=r["buyer_category"],
            buyer_phone=r["buyer_phone"],
            location_name=r["location_name"],
            district=r.get("district") or r["location_name"],
            crop_name=r["crop_name"],
            required_quantity_kg=r["required_quantity_kg"],
            acceptable_grade=Grade(r["acceptable_grade"]),
            max_price_per_kg=r["max_price_per_kg"],
            delivery_date=r["delivery_date"],
            notes=r["notes"] or "",
            is_demo=bool(r["is_demo"]),
            data_source="simulated_demo" if r["is_demo"] else "buyer_submitted",
            created_at=str(r["created_at"]),
        )
        for r in rows
    ]


@app.post("/api/buyer-requirements", response_model=BuyerRequirementOut, status_code=201)
def create_buyer_requirement(payload: BuyerRequirementCreate):
    data = payload.model_dump()
    data["acceptable_grade"] = payload.acceptable_grade.value
    r = insert_buyer_requirement(data)
    return BuyerRequirementOut(
        id=r["id"],
        buyer_name=r["buyer_name"],
        buyer_category=r["buyer_category"],
        buyer_phone=r["buyer_phone"],
        location_name=r["location_name"],
        district=r.get("district") or r["location_name"],
        crop_name=r["crop_name"],
        required_quantity_kg=r["required_quantity_kg"],
        acceptable_grade=Grade(r["acceptable_grade"]),
        max_price_per_kg=r["max_price_per_kg"],
        delivery_date=r["delivery_date"],
        notes=r["notes"] or "",
        is_demo=bool(r["is_demo"]),
        data_source="buyer_submitted",
        created_at=str(r["created_at"]),
    )


@app.get("/api/matches", response_model=List[MatchedListingOut])
def get_requirement_matches():
    reqs = fetch_buyer_requirements()
    listings = fetch_farmer_listings(include_sold=False)
    matches: List[MatchedListingOut] = []

    for req in reqs:
        req_crop = normalize_commodity(req["crop_name"]).lower()
        req_coords = ORIGIN_HUBS.get(req["location_name"], ORIGIN_HUBS["Bengaluru"])
        req_grade_rank = GRADE_RANK.get(req["acceptable_grade"], 1)

        for lot in listings:
            lot_norm = normalize_commodity(lot["crop_name"]).lower()
            if req_crop not in lot_norm and lot_norm not in req_crop:
                continue
            lot_grade_rank = GRADE_RANK.get(lot["grade"], 1)
            if lot_grade_rank < req_grade_rank:
                continue
            if float(lot["asking_rate_per_kg"]) > float(req["max_price_per_kg"]):
                continue

            dist_km = haversine_road_km(req_coords["lat"], req_coords["lng"], lot["lat"], lot["lng"])
            qty = min(float(lot["quantity_kg"]), float(req["required_quantity_kg"]))
            est_transport = round(BASE_DISPATCH_FEE_INR + (dist_km * TRANSPORT_RATE_PER_KM_INR), 2)
            gross = round(qty * float(lot["asking_rate_per_kg"]), 2)
            est_net = round(gross - est_transport - (0.5 * qty), 2)

            matches.append(
                MatchedListingOut(
                    requirement_id=req["id"],
                    listing_id=lot["id"],
                    crop_name=lot["crop_name"],
                    farmer_name=lot["farmer_name"],
                    farmer_phone=lot["farmer_phone"],
                    farmer_location=lot["location_name"],
                    buyer_name=req["buyer_name"],
                    buyer_location=req["location_name"],
                    buyer_category=req["buyer_category"],
                    distance_km=dist_km,
                    farmer_rate_per_kg=lot["asking_rate_per_kg"],
                    buyer_max_price_per_kg=req["max_price_per_kg"],
                    available_kg=lot["quantity_kg"],
                    required_kg=req["required_quantity_kg"],
                    grade=Grade(lot["grade"]),
                    estimated_transport_inr=est_transport,
                    estimated_net_return_inr=est_net,
                    match_reason=(
                        f"Crop & grade match ({lot['grade']}), rate ₹{lot['asking_rate_per_kg']}/kg "
                        f"<= max ₹{req['max_price_per_kg']}/kg, {dist_km} km apart"
                    ),
                )
            )

    matches.sort(key=lambda m: (-m.estimated_net_return_inr, m.distance_km))
    return matches


@app.post("/api/rescue/optimize", response_model=OptimizeResponse)
def rescue_optimize(req: OptimizeRequest):
    comm_key = normalize_commodity(req.commodity).lower()
    buyers = fetch_buyers(comm_key)
    return optimize_rescue(req, buyers)


@app.post("/api/rescue/reroute", response_model=OptimizeResponse)
def rescue_reroute(req: OptimizeRequest):
    comm_key = normalize_commodity(req.commodity).lower()
    buyers = fetch_buyers(comm_key)
    return optimize_rescue(req, buyers)


@app.get("/api/offers", response_model=List[OfferOut])
def get_offers():
    return [OfferOut(**r) for r in fetch_offers()]


@app.post("/api/offers", response_model=OfferOut, status_code=201)
def create_offer(payload: OfferCreate):
    row = insert_offer(payload.model_dump())
    return OfferOut(**row)


@app.patch("/api/offers/{offer_id}/status", response_model=OfferOut)
def update_offer_status(
    offer_id: int, status: str = Query(pattern="^(PENDING|ACCEPTED|DECLINED|COMPLETED)$")
):
    row = set_offer_status(offer_id, status)
    if not row:
        raise HTTPException(status_code=404, detail="Offer not found")
    return OfferOut(**row)


@app.get("/api/orders", response_model=List[OrderOut])
def get_orders():
    return [OrderOut(**r) for r in fetch_orders()]


@app.patch("/api/orders/{order_id}/status", response_model=OrderOut)
def update_order_status(
    order_id: int,
    status: str = Query(pattern="^(CONFIRMED|PICKUP_SCHEDULED|DISPATCHED|COMPLETED)$"),
):
    row = set_order_status(order_id, status)
    if not row:
        raise HTTPException(status_code=404, detail="Order not found")
    return OrderOut(**row)


@app.get("/api/notifications", response_model=List[NotificationOut])
def get_notifications(role: Optional[str] = Query(default=None)):
    rows = fetch_notifications(target_role=role)
    return [
        NotificationOut(
            id=r["id"],
            target_role=r["target_role"],
            title=r["title"],
            message=r["message"],
            notif_type=r["notif_type"],
            is_read=bool(r["is_read"]),
            created_at=str(r["created_at"]),
        )
        for r in rows
    ]


@app.patch("/api/notifications/{notif_id}/read")
def read_notification(notif_id: int):
    if not mark_notification_read(notif_id):
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"read": True}


@app.get("/api/preferences/language")
def read_language_pref(session_key: str = Query(default="default")):
    return {"session_key": session_key, "language_code": get_language_preference(session_key)}


@app.post("/api/preferences/language")
def save_language_pref(payload: LanguagePreferenceIn):
    set_language_preference(payload.session_key, payload.language_code)
    return {"saved": True, "language_code": payload.language_code}


@app.get("/api/analytics/impact", response_model=ImpactMetrics)
def get_impact_metrics():
    summary = fetch_impact_summary()
    return ImpactMetrics(
        total_rescues=summary["total_rescues"],
        total_kg_rescued=round(summary["total_kg_rescued"], 1),
        total_net_recovery_inr=round(summary["total_net_recovery_inr"], 2),
        total_avoided_loss_inr=round(summary["total_avoided_loss_inr"], 2),
        waste_diverted_pct=100.0 if summary["total_kg_rescued"] > 0 else 0.0,
        is_simulated=True,
    )
