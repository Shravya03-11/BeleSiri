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


def test_supply_chain_rbac_enforcement():
    init_db()
    with TestClient(app) as client:
        # Anonymous or farmer cannot perform hub inspection or hub capacity updates
        res_inspect_no_role = client.post(
            "/api/quality/inspect",
            json={"listing_id": 1, "hub_id": 1, "commodity": "Tomato", "quantity_received_kg": 100},
        )
        assert res_inspect_no_role.status_code == 403

        res_inspect_farmer = client.post(
            "/api/quality/inspect",
            headers={"X-BeleSiri-Role": "farmer"},
            json={"listing_id": 1, "hub_id": 1, "commodity": "Tomato", "quantity_received_kg": 100},
        )
        assert res_inspect_farmer.status_code == 403

        # Hub operator cannot submit buyer quality decision or initiate buyer payment
        res_decision_hub = client.post(
            "/api/quality/decision",
            headers={"X-BeleSiri-Role": "hub_operator"},
            json={"listing_id": 1, "inspection_id": 1, "buyer_name": "Test Buyer", "decision": "ACCEPTED"},
        )
        assert res_decision_hub.status_code == 403

        res_pay_farmer = client.post(
            "/api/payments/create-order",
            headers={"X-BeleSiri-Role": "farmer"},
            json={"order_id": 1, "buyer_name": "Test Buyer"},
        )
        assert res_pay_farmer.status_code == 403

        res_cap_buyer = client.patch(
            "/api/hubs/1/capacity",
            headers={"X-BeleSiri-Role": "buyer"},
            json={"available_capacity_kg": 2000, "status": "AVAILABLE"},
        )
        assert res_cap_buyer.status_code == 403


def test_end_to_end_supply_chain_tracking_hub_quality_payment_receipt():
    init_db()
    with TestClient(app) as client:
        # 1. Farmer creates listing -> auto tracking ID + stage 1
        listing_res = client.post(
            "/api/listings",
            headers={"X-BeleSiri-Role": "farmer"},
            json={
                "farmer_name": "E2E Farmer Kempanna",
                "farmer_phone": "+91 99001 11223",
                "crop_name": "Tomato",
                "quantity_kg": 400,
                "grade": "B",
                "asking_rate_per_kg": 6.5,
                "location_name": "Chikkaballapur",
                "district": "Chikkaballapur",
                "village_note": "Mandikal",
                "hours_since_harvest": 1.5,
                "storage_note": "Ventilated crates",
            },
        )
        assert listing_res.status_code == 201
        listing = listing_res.json()
        listing_id = listing["id"]
        tracking_id = listing["tracking_id"]
        assert tracking_id and tracking_id.startswith("BS-TRK-")
        assert listing["current_stage"] == "PRODUCE_LISTED"

        # 2. Recommend hubs nearby
        rec_res = client.get("/api/hubs/nearby?location_name=Chikkaballapur&commodity=Tomato&quantity_kg=400")
        assert rec_res.status_code == 200
        rec = rec_res.json()
        assert rec["recommended"] is not None
        assert rec["recommended"]["status"] not in ("UNAVAILABLE",)
        hub_id = rec["recommended"]["id"]

        # 3. Schedule collection slot
        booking_res = client.post(
            "/api/hubs/bookings",
            headers={"X-BeleSiri-Role": "farmer"},
            json={
                "hub_id": hub_id,
                "listing_id": listing_id,
                "farmer_name": "E2E Farmer Kempanna",
                "commodity": "Tomato",
                "quantity_kg": 400,
                "scheduled_slot": "Today 09:00 AM - 11:00 AM",
            },
        )
        assert booking_res.status_code == 201
        assert booking_res.json()["booking_code"].startswith("BS-HUB-")

        # 4. Hub operator completes quality inspection -> Grade A by criteria
        inspect_res = client.post(
            "/api/quality/inspect",
            headers={"X-BeleSiri-Role": "hub_operator"},
            json={
                "listing_id": listing_id,
                "hub_id": hub_id,
                "commodity": "Tomato",
                "quantity_received_kg": 400,
                "condition": "Firm & glossy",
                "freshness": "High",
                "size_uniformity": "Uniform",
                "colour_appearance": "Bright red",
                "visible_damage_pct": 1.2,
                "spoilage_pct": 0.4,
                "moisture_pct": 91.0,
                "inspector_name": "Mahesh Hub Lead",
                "notes": "Clean crates sorted for processing/retail",
            },
        )
        assert inspect_res.status_code == 201
        qc = inspect_res.json()
        assert qc["assigned_grade"] == "A"
        inspection_id = qc["id"]

        # 5. Buyer submits offer -> Farmer accepts -> Order created
        offer_res = client.post(
            "/api/offers",
            json={
                "listing_id": listing_id,
                "buyer_name": "Bengaluru Fresh Retail",
                "buyer_phone": "+91 80 4112 9001",
                "buyer_location": "Bengaluru",
                "offered_price_per_kg": 9.0,
                "quantity_kg": 400,
                "pickup_note": "Evening insulated van",
            },
        )
        assert offer_res.status_code == 201
        offer_id = offer_res.json()["id"]

        accept_res = client.patch(f"/api/offers/{offer_id}/status?status=ACCEPTED")
        assert accept_res.status_code == 200
        orders = client.get("/api/orders").json()
        order = next(o for o in orders if o["offer_id"] == offer_id)
        order_id = order["id"]

        # 6. Buyer accepts quality inspection
        dec_res = client.post(
            "/api/quality/decision",
            headers={"X-BeleSiri-Role": "buyer"},
            json={
                "listing_id": listing_id,
                "inspection_id": inspection_id,
                "buyer_name": "Bengaluru Fresh Retail",
                "decision": "ACCEPTED",
                "reason": "Grade A meets retail specification",
            },
        )
        assert dec_res.status_code == 200
        assert dec_res.json()["buyer_decision"] == "ACCEPTED"

        # 7. Hub operator updates shipment location & transit milestones
        for st in ("READY_FOR_DISPATCH", "IN_TRANSIT", "DELIVERED"):
            st_res = client.post(
                f"/api/consignments/{tracking_id}/status",
                headers={"X-BeleSiri-Role": "hub_operator"},
                json={"stage_key": st, "actor_name": "Mahesh Hub Lead", "location_name": "NH44 Devanahalli"},
            )
            assert st_res.status_code == 200

        loc_res = client.post(
            "/api/shipments/location",
            headers={"X-BeleSiri-Role": "hub_operator"},
            json={
                "listing_id": listing_id,
                "mode": "MANUAL_MILESTONE",
                "lat": 13.247,
                "lng": 77.712,
                "location_label": "Devanahalli Checkpost Milestone",
                "speed_kmh": 42.0,
                "driver_name": "Ramesh Tempo",
                "eta_minutes": 35,
            },
        )
        assert loc_res.status_code == 200
        assert loc_res.json()["mode"] == "MANUAL_MILESTONE"

        # 8. Buyer initiates UPI payment order (test mode) & verifies signature
        pay_create = client.post(
            "/api/payments/create-order",
            headers={"X-BeleSiri-Role": "buyer"},
            json={
                "order_id": order_id,
                "buyer_name": "Bengaluru Fresh Retail",
                "payment_method": "UPI",
                "distance_km": 48.0,
                "upi_vpa": "retailbuyer@okaxis",
            },
        )
        assert pay_create.status_code == 201
        pay = pay_create.json()
        assert pay["is_simulated"] is True
        assert pay["gateway_mode"] == "TEST_MODE_SIMULATED"
        assert pay["gross_amount_inr"] == 3600.0
        assert pay["net_farmer_payout_inr"] < pay["gross_amount_inr"]
        assert "upi://pay?" in pay["upi_intent_uri"]

        # Tampered HMAC signature must fail
        bad_verify = client.post(
            "/api/payments/verify",
            headers={"X-BeleSiri-Role": "buyer"},
            json={
                "payment_id": pay["id"],
                "gateway_order_id": pay["gateway_order_id"],
                "gateway_payment_id": f"pay_test_{pay['id']:05d}",
                "signature": "invalid-tampered-signature",
            },
        )
        assert bad_verify.status_code == 400

        # Valid HMAC signature settles payment + creates receipt + logs PAYMENT_COMPLETED
        good_verify = client.post(
            "/api/payments/verify",
            headers={"X-BeleSiri-Role": "buyer"},
            json={
                "payment_id": pay["id"],
                "gateway_order_id": pay["gateway_order_id"],
                "gateway_payment_id": f"pay_test_{pay['id']:05d}",
                "signature": pay["test_signature_preview"],
            },
        )
        assert good_verify.status_code == 200
        assert good_verify.json()["status"] == "PAID"

        rcpt_res = client.get(f"/api/transactions/{pay['id']}/receipt")
        assert rcpt_res.status_code == 200
        assert rcpt_res.json()["receipt_number"].startswith("BS-RCPT-")
        assert rcpt_res.json()["net_farmer_payout_inr"] == pay["net_farmer_payout_inr"]

        # 9. Verify full persisted 13-stage timeline
        trk_res = client.get(f"/api/consignments/{tracking_id}/tracking")
        assert trk_res.status_code == 200
        trk_data = trk_res.json()
        assert trk_data["listing"]["current_stage"] == "PAYMENT_COMPLETED"
        stage_keys = [e["stage_key"] for e in trk_data["events"]]
        assert "PRODUCE_LISTED" in stage_keys
        assert "COLLECTION_SCHEDULED" in stage_keys
        assert "QUALITY_INSPECTION" in stage_keys
        assert "IN_TRANSIT" in stage_keys
        assert "PAYMENT_COMPLETED" in stage_keys

        # Cleanup test listing row
        client.delete(f"/api/listings/{listing_id}")
