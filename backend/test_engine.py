"""End-to-end acceptance and unit tests for BeleSiri backend."""

from fastapi.testclient import TestClient

from db import fetch_buyers, init_db
from engine import optimize_rescue
from main import app
from models import Grade, OptimizeRequest


def test_health_and_market_prices_and_csv_import():
    init_db()
    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        prices_res = client.get("/api/market-prices?commodity=chrysanthemum")
        assert prices_res.status_code == 200
        prices = prices_res.json()
        assert len(prices) >= 1
        assert prices[0]["source_type"] == "simulated_demo"

        csv_res = client.post(
            "/api/market-prices/import-csv",
            json={
                "csv_text": (
                    "commodity,market,district,state,min_price,max_price,modal_price,price_date,unit\n"
                    "Tomato,Test APMC,Chikkaballapur,Karnataka,400,700,550,2026-12-01,quintal\n"
                )
            },
        )
        assert csv_res.status_code == 200
        assert csv_res.json()["imported_count"] == 1

        risk_res = client.get("/api/market-risk?commodity=chrysanthemum")
        assert risk_res.status_code == 200
        assert risk_res.json()["hubs"][0]["risk_level"] == "CRASH_ALERT"


def test_chrysanthemum_optimization_and_rejection_reroute():
    init_db()
    buyers = fetch_buyers("chrysanthemum")
    req = OptimizeRequest(
        commodity="chrysanthemum",
        origin_hub="Chikkaballapur",
        quantity_kg=500.0,
        grade=Grade.B,
        hours_since_harvest=4.0,
    )
    res = optimize_rescue(req, buyers)
    assert res.recommended_plan.primary is not None
    primary_id = res.recommended_plan.primary.buyer_id
    assert res.recommended_plan.primary.breakdown.net_return_per_kg > 0
    assert len(res.recommended_plan.primary.reasons) >= 3

    reroute_req = OptimizeRequest(
        commodity="chrysanthemum",
        origin_hub="Chikkaballapur",
        quantity_kg=500.0,
        grade=Grade.B,
        hours_since_harvest=4.0,
        rejected_buyer_ids=[primary_id],
        extra_delay_hours=2.0,
    )
    reroute_res = optimize_rescue(reroute_req, buyers)
    assert reroute_res.recommended_plan.primary is not None
    assert reroute_res.recommended_plan.primary.buyer_id != primary_id


def test_full_acceptance_farmer_to_buyer_offer_order_flow():
    init_db()
    with TestClient(app) as client:
        create_res = client.post(
            "/api/listings",
            json={
                "farmer_name": "Acceptance Farmer",
                "farmer_phone": "+91 98450 99887",
                "crop_name": "Chrysanthemum",
                "quantity_kg": 500,
                "grade": "B",
                "asking_rate_per_kg": 11.0,
                "location_name": "Chikkaballapur",
                "district": "Chikkaballapur",
                "village_note": "Nandi Cross",
                "hours_since_harvest": 2.0,
                "storage_note": "Shade baskets",
            },
        )
        assert create_res.status_code == 201
        listing = create_res.json()
        listing_id = listing["id"]
        assert listing["data_source"] == "farmer_submitted"

        browse_res = client.get("/api/listings?buyer_location=Bengaluru&crop=Chrysanthemum&include_sold=false")
        assert browse_res.status_code == 200
        assert any(item["id"] == listing_id for item in browse_res.json())

        offer_res = client.post(
            "/api/offers",
            json={
                "listing_id": listing_id,
                "buyer_name": "Acceptance Florist",
                "buyer_phone": "+91 80 2233 4455",
                "buyer_location": "Bengaluru",
                "offered_price_per_kg": 12.0,
                "quantity_kg": 500,
                "pickup_note": "Morning tempo",
            },
        )
        assert offer_res.status_code == 201
        offer_id = offer_res.json()["id"]

        offers_res = client.get("/api/offers")
        assert any(o["id"] == offer_id for o in offers_res.json())

        accept_res = client.patch(f"/api/offers/{offer_id}/status?status=ACCEPTED")
        assert accept_res.status_code == 200
        assert accept_res.json()["status"] == "ACCEPTED"

        orders_res = client.get("/api/orders")
        assert orders_res.status_code == 200
        assert any(ord_row["offer_id"] == offer_id for ord_row in orders_res.json())

        client.delete(f"/api/listings/{listing_id}")
