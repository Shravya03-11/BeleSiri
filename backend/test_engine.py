"""End-to-end acceptance, Market Intelligence, Market Watch, and unit tests for BeleSiri backend."""

from fastapi.testclient import TestClient

from db import fetch_buyers, init_db
from engine import optimize_rescue
from main import app
from models import Grade, OptimizeRequest


def test_commodities_trends_compare_and_discovery():
    init_db()
    with TestClient(app) as client:
        # Broad dynamic catalogue includes Tomato, Spinach, Beetroot, Ragi, etc.
        cat_res = client.get("/api/commodities")
        assert cat_res.status_code == 200
        commodities = cat_res.json()
        names = {c["name"] for c in commodities}
        assert {"Tomato", "Spinach", "Chrysanthemum", "Ragi", "Beetroot"}.issubset(names)

        # Commodity without history honestly reports data_available=False
        empty_trend = client.get("/api/market-prices/trends?commodity=Beetroot&days=30")
        assert empty_trend.status_code == 200
        assert empty_trend.json()["data_available"] is False
        assert empty_trend.json()["series"] == []

        # Tomato and Spinach return dated historical series
        tomato_trend = client.get("/api/market-prices/trends?commodity=Tomato&days=30")
        assert tomato_trend.status_code == 200
        t_data = tomato_trend.json()
        assert t_data["data_available"] is True
        assert len(t_data["series"]) >= 7
        assert t_data["data_status"] == "demonstration"

        cmp_res = client.get("/api/market-prices/compare?commodities=Tomato,Spinach&days=14")
        assert cmp_res.status_code == 200
        assert len(cmp_res.json()["series"]) >= 7

        disc_res = client.get("/api/discovery")
        assert disc_res.status_code == 200
        assert len(disc_res.json()["declining_prices"]) >= 1
        assert len(disc_res.json()["rising_prices"]) >= 1


def test_market_watch_alerts_and_preferences():
    init_db()
    with TestClient(app) as client:
        status_res = client.get("/api/market-watch/status")
        assert status_res.status_code == 200
        assert status_res.json()["active_alert_count"] >= 1

        alerts_res = client.get("/api/market-watch/alerts")
        assert alerts_res.status_code == 200
        alerts = alerts_res.json()
        assert any(a["commodity"] in ("Tomato", "Chrysanthemum") for a in alerts)

        first_id = alerts[0]["id"]
        read_res = client.patch(f"/api/market-watch/alerts/{first_id}/read")
        assert read_res.status_code == 200

        pref_res = client.post(
            "/api/market-watch/preferences",
            json={
                "followed_crops": ["Tomato", "Spinach"],
                "followed_markets": ["Chikkaballapur APMC"],
                "watch_pct": 5.0,
                "significant_pct": 10.0,
                "critical_pct": 20.0,
            },
        )
        assert pref_res.status_code == 200
        assert "Spinach" in pref_res.json()["followed_crops"]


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
                "crop_name": "Tomato",
                "quantity_kg": 500,
                "grade": "B",
                "asking_rate_per_kg": 7.0,
                "location_name": "Chikkaballapur",
                "district": "Chikkaballapur",
                "village_note": "Nandi Cross",
                "hours_since_harvest": 2.0,
                "storage_note": "Plastic crates",
            },
        )
        assert create_res.status_code == 201
        listing = create_res.json()
        listing_id = listing["id"]

        offer_res = client.post(
            "/api/offers",
            json={
                "listing_id": listing_id,
                "buyer_name": "Acceptance Wholesaler",
                "buyer_phone": "+91 80 2233 4455",
                "buyer_location": "Bengaluru",
                "offered_price_per_kg": 8.0,
                "quantity_kg": 500,
                "pickup_note": "Morning tempo",
            },
        )
        assert offer_res.status_code == 201
        offer_id = offer_res.json()["id"]

        accept_res = client.patch(f"/api/offers/{offer_id}/status?status=ACCEPTED")
        assert accept_res.status_code == 200
        assert accept_res.json()["status"] == "ACCEPTED"

        orders_res = client.get("/api/orders")
        assert any(ord_row["offer_id"] == offer_id for ord_row in orders_res.json())

        client.delete(f"/api/listings/{listing_id}")
