"""SQLite database schema, environment-configurable path, and labelled Karnataka seed data."""

import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from market_service import normalize_commodity

DEFAULT_DB = Path(__file__).resolve().parent / "belesiri.db"
DB_PATH = Path(os.getenv("BELESIRI_DB_PATH", str(DEFAULT_DB)))
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

ORIGIN_HUBS: Dict[str, Dict[str, Any]] = {
    "Chikkaballapur": {"lat": 13.4355, "lng": 77.7315, "district": "Chikkaballapur"},
    "Devanahalli": {"lat": 13.2466, "lng": 77.7116, "district": "Bengaluru Rural"},
    "Doddaballapur": {"lat": 13.2927, "lng": 77.5432, "district": "Bengaluru Rural"},
    "Bengaluru": {"lat": 12.9716, "lng": 77.5946, "district": "Bengaluru"},
    "Yelahanka": {"lat": 13.1007, "lng": 77.5963, "district": "Bengaluru"},
    "Kolar": {"lat": 13.1362, "lng": 78.1291, "district": "Kolar"},
    "Mandya": {"lat": 12.5218, "lng": 76.8951, "district": "Mandya"},
    "Madanapalle": {"lat": 13.5503, "lng": 78.5029, "district": "Annamayya"},
    "Hosur": {"lat": 12.7409, "lng": 77.8253, "district": "Krishnagiri"},
    "Tumakuru": {"lat": 13.3379, "lng": 77.1173, "district": "Tumakuru"},
    "Ramanagara": {"lat": 12.7150, "lng": 77.2813, "district": "Ramanagara"},
    "Mysuru": {"lat": 12.2958, "lng": 76.6394, "district": "Mysuru"},
}

NOW_ISO = datetime.now(timezone.utc).isoformat()
TODAY_DATE = NOW_ISO[:10]

SEED_MARKET_PRICES = [
    # Chrysanthemum
    ("Chrysanthemum", "Chikkaballapur APMC", "Chikkaballapur", "Karnataka", 1.0, 2.5, 1.0, 12.0, TODAY_DATE, 42.75, 15.0, 0.22, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    ("Chrysanthemum", "Devanahalli Market", "Bengaluru Rural", "Karnataka", 6.0, 11.0, 8.5, 12.0, TODAY_DATE, 18.0, 14.0, 0.48, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    ("Chrysanthemum", "KR Market Bengaluru", "Bengaluru", "Karnataka", 10.0, 16.0, 13.0, 15.0, TODAY_DATE, 38.0, 32.0, 0.72, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    # Tomatoes
    ("Tomato", "Chikkaballapur APMC", "Chikkaballapur", "Karnataka", 4.0, 8.0, 5.5, 13.0, TODAY_DATE, 145.0, 80.0, 0.34, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    ("Tomato", "Doddaballapur APMC", "Bengaluru Rural", "Karnataka", 6.0, 10.0, 8.0, 13.5, TODAY_DATE, 92.0, 75.0, 0.52, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    ("Tomato", "Bengaluru APMC", "Bengaluru", "Karnataka", 11.0, 16.0, 13.5, 16.0, TODAY_DATE, 140.0, 125.0, 0.75, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    # Onions
    ("Onion", "Bengaluru APMC", "Bengaluru", "Karnataka", 14.0, 21.0, 17.5, 19.0, TODAY_DATE, 260.0, 230.0, 0.68, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    ("Onion", "Chikkaballapur APMC", "Chikkaballapur", "Karnataka", 12.0, 18.0, 15.0, 18.0, TODAY_DATE, 65.0, 50.0, 0.56, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    # Potatoes
    ("Potato", "Chikkaballapur APMC", "Chikkaballapur", "Karnataka", 11.0, 17.0, 14.0, 16.0, TODAY_DATE, 88.0, 70.0, 0.60, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    ("Potato", "Bengaluru APMC", "Bengaluru", "Karnataka", 15.0, 21.0, 18.0, 19.0, TODAY_DATE, 190.0, 175.0, 0.74, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    # Marigold
    ("Marigold", "Bengaluru Rural Hub", "Bengaluru Rural", "Karnataka", 7.0, 14.0, 10.5, 15.0, TODAY_DATE, 24.0, 16.0, 0.54, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    ("Marigold", "KR Market Bengaluru", "Bengaluru", "Karnataka", 12.0, 18.0, 15.0, 17.0, TODAY_DATE, 30.0, 26.0, 0.70, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    # Jasmine
    ("Jasmine", "Chikkaballapur Flower Market", "Chikkaballapur", "Karnataka", 35.0, 55.0, 44.0, 72.0, TODAY_DATE, 11.0, 6.5, 0.44, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
    ("Jasmine", "KR Market Bengaluru", "Bengaluru", "Karnataka", 58.0, 82.0, 70.0, 80.0, TODAY_DATE, 16.0, 14.0, 0.76, "Demonstration Seed (Karnataka Corridor)", "simulated_demo", NOW_ISO),
]

SEED_BUYERS = [
    # Chrysanthemum
    ("Chikkaballapur Local Mandi", "Local Mandi", "Chikkaballapur", "Chikkaballapur", 13.4355, 77.7315, "chrysanthemum", json.dumps(["A", "B", "C"]), 1.0, 1, 5000.0, 1.0, 0.50, 0.02, 0.30, "+91 8156 200101", 1),
    ("Devanahalli Temple & Garland Collective", "Garland Manufacturer", "Devanahalli", "Bengaluru Rural", 13.2466, 77.7116, "chrysanthemum", json.dumps(["A", "B"]), 14.0, 0, 600.0, 4.0, 0.50, 0.02, 0.35, "+91 80 2768 1042", 1),
    ("KR Market Wholesale Florists", "Wholesale Florist", "Bengaluru", "Bengaluru", 12.9634, 77.5758, "chrysanthemum", json.dumps(["A", "B"]), 16.0, 0, 350.0, 6.0, 0.80, 0.03, 0.40, "+91 80 2670 4411", 1),
    ("Yelahanka Event Decorators Hub", "Event Decorator", "Yelahanka", "Bengaluru", 13.1007, 77.5963, "chrysanthemum", json.dumps(["A"]), 15.5, 0, 250.0, 8.0, 0.80, 0.02, 0.40, "+91 80 2846 0912", 1),
    ("Hosur Agarbatti & Natural Dye Unit", "Flower Processor", "Hosur", "Krishnagiri", 12.7409, 77.8253, "chrysanthemum", json.dumps(["A", "B", "C"]), 9.0, 1, 3000.0, 1.0, 0.30, 0.01, 0.15, "+91 4344 242190", 1),
    ("Tumakuru Flower Retailers Association", "Retail Florist", "Tumakuru", "Tumakuru", 13.3379, 77.1173, "chrysanthemum", json.dumps(["A", "B"]), 12.5, 0, 400.0, 5.0, 0.70, 0.02, 0.40, "+91 816 2278450", 1),
    # Tomato
    ("Chikkaballapur Local Mandi (Tomato)", "Local Mandi", "Chikkaballapur", "Chikkaballapur", 13.4355, 77.7315, "tomato", json.dumps(["A", "B", "C"]), 4.0, 1, 8000.0, 1.0, 0.40, 0.02, 0.25, "+91 8156 200105", 1),
    ("Doddaballapur Crate Wholesalers", "Wholesaler", "Doddaballapur", "Bengaluru Rural", 13.2927, 77.5432, "tomato", json.dumps(["A", "B"]), 9.5, 0, 1800.0, 6.0, 0.65, 0.02, 0.35, "+91 80 2762 4110", 1),
    ("Hosur Tomato Pulp & Puree Plant", "Food Processor", "Hosur", "Krishnagiri", 12.7409, 77.8253, "tomato", json.dumps(["A", "B", "C"]), 10.0, 1, 6000.0, 2.0, 0.35, 0.01, 0.15, "+91 4344 276511", 1),
    ("Bengaluru Supermarket DC", "Retailer", "Bengaluru", "Bengaluru", 12.9716, 77.5946, "tomato", json.dumps(["A"]), 14.5, 0, 1200.0, 12.0, 0.90, 0.03, 0.40, "+91 80 4112 0987", 1),
    # Onion, Potato, Marigold, Jasmine
    ("Bengaluru Yeshwanthpur Onion Traders", "Wholesaler", "Bengaluru", "Bengaluru", 12.9716, 77.5946, "onion", json.dumps(["A", "B", "C"]), 18.0, 0, 5000.0, 2.0, 0.60, 0.02, 0.10, "+91 80 2337 8890", 1),
    ("Devanahalli Bulk Cold-Store Buyers", "Bulk Purchaser", "Devanahalli", "Bengaluru Rural", 13.2466, 77.7116, "potato", json.dumps(["A", "B"]), 16.5, 0, 4000.0, 2.0, 0.50, 0.02, 0.10, "+91 80 2768 4400", 1),
    ("Bengaluru Festival Garland Collective", "Garland Manufacturer", "Bengaluru", "Bengaluru", 12.9634, 77.5758, "marigold", json.dumps(["A", "B"]), 15.0, 0, 1200.0, 4.0, 0.60, 0.02, 0.30, "+91 80 2670 9123", 1),
    ("Bengaluru Malleswaram Jasmine Guild", "Florist", "Bengaluru", "Bengaluru", 12.9716, 77.5946, "jasmine", json.dumps(["A", "B"]), 68.0, 0, 400.0, 3.0, 1.20, 0.02, 0.40, "+91 80 2334 6521", 1),
]


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, col_def: str) -> None:
    existing = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in existing:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_def}")


def init_db() -> None:
    """Create all BeleSiri SQLite tables and deterministically seed demonstration data."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS farmers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                district TEXT NOT NULL,
                village TEXT DEFAULT '',
                preferred_language TEXT NOT NULL DEFAULT 'kn',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS buyers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                buyer_type TEXT NOT NULL,
                hub_name TEXT NOT NULL,
                district TEXT DEFAULT '',
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                commodity TEXT NOT NULL,
                accepted_grades_json TEXT NOT NULL,
                offer_price_per_kg REAL NOT NULL,
                flat_grade_pricing INTEGER NOT NULL DEFAULT 0,
                available_capacity_kg REAL NOT NULL,
                min_residual_hours REAL NOT NULL DEFAULT 2.0,
                handling_cost_per_kg REAL NOT NULL DEFAULT 0.5,
                commission_pct REAL NOT NULL DEFAULT 0.02,
                spoilage_sensitivity REAL NOT NULL DEFAULT 0.30,
                phone_sim TEXT NOT NULL,
                is_demo INTEGER NOT NULL DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS market_prices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commodity TEXT NOT NULL,
                market_name TEXT NOT NULL,
                district TEXT NOT NULL,
                state TEXT NOT NULL DEFAULT 'Karnataka',
                min_price_per_kg REAL NOT NULL,
                max_price_per_kg REAL NOT NULL,
                modal_price_per_kg REAL NOT NULL,
                prev_modal_price_per_kg REAL NOT NULL,
                price_date TEXT NOT NULL,
                arrivals_tons REAL NOT NULL DEFAULT 0.0,
                avg_arrivals_tons REAL NOT NULL DEFAULT 0.0,
                demand_index REAL NOT NULL DEFAULT 0.5,
                source TEXT NOT NULL,
                source_type TEXT NOT NULL,
                last_updated TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS farmer_listings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                farmer_name TEXT NOT NULL,
                farmer_phone TEXT NOT NULL,
                crop_name TEXT NOT NULL,
                normalized_commodity TEXT DEFAULT '',
                quantity_kg REAL NOT NULL,
                grade TEXT NOT NULL,
                asking_rate_per_kg REAL NOT NULL,
                location_name TEXT NOT NULL,
                district TEXT DEFAULT '',
                village_note TEXT DEFAULT '',
                harvest_date TEXT DEFAULT '',
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                hours_since_harvest REAL NOT NULL,
                storage_note TEXT DEFAULT '',
                photo_data_url TEXT DEFAULT '',
                is_demo INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'AVAILABLE',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS buyer_requirements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                buyer_name TEXT NOT NULL,
                buyer_category TEXT NOT NULL,
                buyer_phone TEXT NOT NULL,
                location_name TEXT NOT NULL,
                district TEXT DEFAULT '',
                crop_name TEXT NOT NULL,
                required_quantity_kg REAL NOT NULL,
                acceptable_grade TEXT NOT NULL,
                max_price_per_kg REAL NOT NULL,
                delivery_date TEXT NOT NULL,
                notes TEXT DEFAULT '',
                is_demo INTEGER NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS offers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                buyer_name TEXT NOT NULL,
                buyer_phone TEXT NOT NULL,
                buyer_location TEXT NOT NULL,
                offered_price_per_kg REAL NOT NULL,
                quantity_kg REAL NOT NULL,
                pickup_note TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'PENDING',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                offer_id INTEGER,
                crop_name TEXT NOT NULL,
                farmer_name TEXT NOT NULL,
                buyer_name TEXT NOT NULL,
                quantity_kg REAL NOT NULL,
                agreed_price_per_kg REAL NOT NULL,
                total_amount_inr REAL NOT NULL,
                pickup_note TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'CONFIRMED',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS transport_estimates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                origin_hub TEXT NOT NULL,
                destination_hub TEXT NOT NULL,
                distance_km REAL NOT NULL,
                travel_hours REAL NOT NULL,
                base_fee_inr REAL NOT NULL,
                per_km_rate_inr REAL NOT NULL,
                estimated_cost_inr REAL NOT NULL,
                source_type TEXT NOT NULL DEFAULT 'calculated_estimate'
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                target_role TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                notif_type TEXT NOT NULL DEFAULT 'info',
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS language_preferences (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_key TEXT UNIQUE NOT NULL,
                language_code TEXT NOT NULL,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS rescue_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commodity TEXT NOT NULL,
                origin_hub TEXT NOT NULL,
                quantity_kg REAL NOT NULL,
                grade TEXT NOT NULL,
                hours_since_harvest REAL NOT NULL,
                recommended_buyer_id INTEGER,
                net_return_total REAL NOT NULL,
                avoided_loss_total REAL NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )

        # Backfill columns on existing tables if belesiri.db existed from earlier step
        _ensure_column(conn, "buyers", "district", "TEXT DEFAULT ''")
        _ensure_column(conn, "buyers", "commission_pct", "REAL NOT NULL DEFAULT 0.02")
        _ensure_column(conn, "buyers", "is_demo", "INTEGER NOT NULL DEFAULT 1")
        _ensure_column(conn, "farmer_listings", "normalized_commodity", "TEXT DEFAULT ''")
        _ensure_column(conn, "farmer_listings", "district", "TEXT DEFAULT ''")
        _ensure_column(conn, "farmer_listings", "harvest_date", "TEXT DEFAULT ''")
        _ensure_column(conn, "farmer_listings", "photo_data_url", "TEXT DEFAULT ''")
        _ensure_column(conn, "buyer_requirements", "district", "TEXT DEFAULT ''")

        if conn.execute("SELECT COUNT(*) FROM farmers").fetchone()[0] == 0:
            conn.executemany(
                "INSERT INTO farmers (name, phone, district, village, preferred_language) VALUES (?, ?, ?, ?, ?)",
                [
                    ("Ramesh Gowda", "+91 98451 22310", "Chikkaballapur", "Nandi Cross", "kn"),
                    ("Manjunath Reddy", "+91 97410 66204", "Bengaluru Rural", "Vijayapura Road, Devanahalli", "kn"),
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM market_prices").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO market_prices (
                    commodity, market_name, district, state,
                    min_price_per_kg, max_price_per_kg, modal_price_per_kg, prev_modal_price_per_kg,
                    price_date, arrivals_tons, avg_arrivals_tons, demand_index,
                    source, source_type, last_updated
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                SEED_MARKET_PRICES,
            )

        if conn.execute("SELECT COUNT(*) FROM buyers").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO buyers (
                    name, buyer_type, hub_name, district, lat, lng, commodity,
                    accepted_grades_json, offer_price_per_kg, flat_grade_pricing,
                    available_capacity_kg, min_residual_hours,
                    handling_cost_per_kg, commission_pct, spoilage_sensitivity, phone_sim, is_demo
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                SEED_BUYERS,
            )

        if conn.execute("SELECT COUNT(*) FROM farmer_listings").fetchone()[0] == 0:
            seed_listings = [
                ("Ramesh Gowda", "+91 98451 22310", "Chrysanthemum (Sevanthige)", "Chrysanthemum", 500.0, "B", 11.0, "Chikkaballapur", "Chikkaballapur", "Nandi Cross Road", TODAY_DATE, 13.4355, 77.7315, 3.0, "Ventilated bamboo baskets under shade", "", 1, "AVAILABLE"),
                ("Manjunath Reddy", "+91 97410 66204", "Marigold", "Marigold", 350.0, "A", 14.0, "Devanahalli", "Bengaluru Rural", "Vijayapura Road", TODAY_DATE, 13.2466, 77.7116, 2.0, "Fresh morning cut in shade shed", "", 1, "AVAILABLE"),
                ("Lakshmi Narayana", "+91 99002 41875", "Country Tomatoes", "Tomato", 1200.0, "B", 6.5, "Doddaballapur", "Bengaluru Rural", "Tubagere Hobli", TODAY_DATE, 13.2927, 77.5432, 4.0, "Plastic crates ready for pickup", "", 1, "AVAILABLE"),
                ("Savitha Devi", "+91 94482 19532", "Red Onions", "Onion", 1800.0, "A", 16.0, "Chikkaballapur", "Chikkaballapur", "Sidlaghatta Cross", TODAY_DATE, 13.4355, 77.7315, 10.0, "Dry gunny sacks in barn", "", 1, "AVAILABLE"),
                ("Basavaraj K", "+91 98863 77102", "Potatoes", "Potato", 1500.0, "B", 13.5, "Devanahalli", "Bengaluru Rural", "Avathi Gate", TODAY_DATE, 13.2466, 77.7116, 14.0, "Sorted 50 kg bags", "", 1, "AVAILABLE"),
                ("Anitha Kumari", "+91 97312 88904", "Jasmine", "Jasmine", 120.0, "A", 62.0, "Chikkaballapur", "Chikkaballapur", "Peresandra", TODAY_DATE, 13.4355, 77.7315, 1.5, "Moist banana-leaf lined baskets", "", 1, "AVAILABLE"),
            ]
            conn.executemany(
                """
                INSERT INTO farmer_listings (
                    farmer_name, farmer_phone, crop_name, normalized_commodity, quantity_kg, grade,
                    asking_rate_per_kg, location_name, district, village_note, harvest_date, lat, lng,
                    hours_since_harvest, storage_note, photo_data_url, is_demo, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_listings,
            )

        if conn.execute("SELECT COUNT(*) FROM buyer_requirements").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO buyer_requirements (
                    buyer_name, buyer_category, buyer_phone, location_name, district,
                    crop_name, required_quantity_kg, acceptable_grade,
                    max_price_per_kg, delivery_date, notes, is_demo
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    ("Devanahalli Temple & Garland Collective", "Garland Manufacturer", "+91 80 2768 1042", "Devanahalli", "Bengaluru Rural", "Chrysanthemum", 600.0, "B", 14.0, "Today", "Temple garland bulk requirement", 1),
                    ("Doddaballapur Crate Wholesalers", "Wholesaler", "+91 80 2762 4110", "Doddaballapur", "Bengaluru Rural", "Tomato", 1500.0, "B", 9.5, "Tomorrow morning", "Crate pickup available", 1),
                    ("Bengaluru Festival Garland Collective", "Garland Manufacturer", "+91 80 2670 9123", "Bengaluru", "Bengaluru", "Marigold", 400.0, "A", 16.0, "Today", "Grade A orange/yellow blooms", 1),
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM offers").fetchone()[0] == 0:
            conn.execute(
                """
                INSERT INTO offers (
                    listing_id, buyer_name, buyer_phone, buyer_location,
                    offered_price_per_kg, quantity_kg, pickup_note, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (1, "Devanahalli Temple & Garland Collective", "+91 80 2768 1042", "Devanahalli", 12.0, 500.0, "Sample offer: Tempo pickup at 4 PM", "PENDING"),
            )

        if conn.execute("SELECT COUNT(*) FROM transport_estimates").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO transport_estimates (
                    origin_hub, destination_hub, distance_km, travel_hours,
                    base_fee_inr, per_km_rate_inr, estimated_cost_inr, source_type
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    ("Chikkaballapur", "Devanahalli", 27.0, 1.3, 300.0, 18.0, 786.0, "calculated_estimate"),
                    ("Chikkaballapur", "Bengaluru", 68.5, 2.5, 300.0, 18.0, 1533.0, "calculated_estimate"),
                    ("Chikkaballapur", "Hosur", 99.6, 3.3, 300.0, 18.0, 2093.0, "calculated_estimate"),
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM notifications").fetchone()[0] == 0:
            conn.executemany(
                "INSERT INTO notifications (target_role, title, message, notif_type) VALUES (?, ?, ?, ?)",
                [
                    ("farmer", "Chikkaballapur Chrysanthemum Price Alert (Sample)", "Sample mandi modal price dropped to ₹1/kg. Alternative garland and dye buyers are offering higher net returns.", "alert"),
                    ("buyer", "New Surplus Lots in Bengaluru Rural & Chikkaballapur", "500 kg Chrysanthemum and 1,200 kg Tomatoes are listed for direct farm pickup.", "info"),
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM rescue_logs").fetchone()[0] == 0:
            conn.execute(
                """
                INSERT INTO rescue_logs (
                    commodity, origin_hub, quantity_kg, grade,
                    hours_since_harvest, recommended_buyer_id,
                    net_return_total, avoided_loss_total, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                ("chrysanthemum", "Chikkaballapur", 500.0, "B", 4.0, 2, 5025.0, 6275.0, "SEEDED_DEMO"),
            )


def upsert_market_prices(rows: List[Dict[str, Any]]) -> int:
    if not rows:
        return 0
    with get_connection() as conn:
        for r in rows:
            existing = conn.execute(
                "SELECT id, modal_price_per_kg FROM market_prices WHERE LOWER(commodity) = LOWER(?) AND LOWER(market_name) = LOWER(?)",
                (r["commodity"], r["market_name"]),
            ).fetchone()
            if existing:
                conn.execute(
                    """
                    UPDATE market_prices SET
                        district = ?, state = ?, min_price_per_kg = ?, max_price_per_kg = ?,
                        prev_modal_price_per_kg = ?, modal_price_per_kg = ?, price_date = ?,
                        arrivals_tons = ?, avg_arrivals_tons = ?, demand_index = ?,
                        source = ?, source_type = ?, last_updated = ?
                    WHERE id = ?
                    """,
                    (
                        r["district"], r["state"], r["min_price_per_kg"], r["max_price_per_kg"],
                        existing["modal_price_per_kg"], r["modal_price_per_kg"], r["price_date"],
                        r["arrivals_tons"], r["avg_arrivals_tons"], r["demand_index"],
                        r["source"], r["source_type"], r["last_updated"], existing["id"],
                    ),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO market_prices (
                        commodity, market_name, district, state,
                        min_price_per_kg, max_price_per_kg, modal_price_per_kg, prev_modal_price_per_kg,
                        price_date, arrivals_tons, avg_arrivals_tons, demand_index,
                        source, source_type, last_updated
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        r["commodity"], r["market_name"], r["district"], r["state"],
                        r["min_price_per_kg"], r["max_price_per_kg"], r["modal_price_per_kg"], r["prev_modal_price_per_kg"],
                        r["price_date"], r["arrivals_tons"], r["avg_arrivals_tons"], r["demand_index"],
                        r["source"], r["source_type"], r["last_updated"],
                    ),
                )
    return len(rows)


def fetch_market_prices(commodity: Optional[str] = None, district: Optional[str] = None) -> List[Dict[str, Any]]:
    clauses: List[str] = []
    params: List[Any] = []
    if commodity:
        clauses.append("LOWER(commodity) = LOWER(?)")
        params.append(normalize_commodity(commodity))
    if district:
        clauses.append("LOWER(district) = LOWER(?)")
        params.append(district.strip())
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        rows = conn.execute(f"SELECT * FROM market_prices {where} ORDER BY id", params).fetchall()
    return [dict(r) for r in rows]


def fetch_farmers() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM farmers ORDER BY id DESC").fetchall()
    return [dict(r) for r in rows]


def insert_farmer(data: Dict[str, Any]) -> Dict[str, Any]:
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO farmers (name, phone, district, village, preferred_language) VALUES (?, ?, ?, ?, ?)",
            (data["name"], data["phone"], data["district"], data.get("village", ""), data.get("preferred_language", "kn")),
        )
        row = conn.execute("SELECT * FROM farmers WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row)


def fetch_buyers(commodity: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_connection() as conn:
        if commodity:
            rows = conn.execute(
                "SELECT * FROM buyers WHERE LOWER(commodity) = LOWER(?) ORDER BY id",
                (commodity.strip(),),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM buyers ORDER BY id DESC").fetchall()
    buyers: List[Dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        item["accepted_grades"] = json.loads(item["accepted_grades_json"])
        buyers.append(item)
    return buyers


def insert_buyer(data: Dict[str, Any]) -> Dict[str, Any]:
    coords = ORIGIN_HUBS.get(data["hub_name"], ORIGIN_HUBS["Bengaluru"])
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO buyers (
                name, buyer_type, hub_name, district, lat, lng, commodity,
                accepted_grades_json, offer_price_per_kg, flat_grade_pricing,
                available_capacity_kg, min_residual_hours,
                handling_cost_per_kg, commission_pct, spoilage_sensitivity, phone_sim, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 2.0, ?, ?, 0.30, ?, 0)
            """,
            (
                data["name"],
                data["buyer_type"],
                data["hub_name"],
                data["district"] or coords["district"],
                coords["lat"],
                coords["lng"],
                normalize_commodity(data["commodity"]).lower(),
                json.dumps(data["accepted_grades"]),
                data["offer_price_per_kg"],
                data["available_capacity_kg"],
                data["handling_cost_per_kg"],
                data["commission_pct"],
                data["phone"],
            ),
        )
        row = conn.execute("SELECT * FROM buyers WHERE id = ?", (cur.lastrowid,)).fetchone()
    item = dict(row)
    item["accepted_grades"] = json.loads(item["accepted_grades_json"])
    return item


def fetch_farmer_listings(include_sold: bool = True) -> List[Dict[str, Any]]:
    query = "SELECT * FROM farmer_listings"
    if not include_sold:
        query += " WHERE status = 'AVAILABLE'"
    query += " ORDER BY id DESC"
    with get_connection() as conn:
        rows = conn.execute(query).fetchall()
    return [dict(r) for r in rows]


def insert_farmer_listing(data: Dict[str, Any]) -> Dict[str, Any]:
    coords = ORIGIN_HUBS.get(data["location_name"], ORIGIN_HUBS["Chikkaballapur"])
    norm_crop = normalize_commodity(data["crop_name"])
    district = data.get("district") or coords["district"]
    harvest_date = data.get("harvest_date") or datetime.now(timezone.utc).strftime("%Y-%m-%d")

    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO farmer_listings (
                farmer_name, farmer_phone, crop_name, normalized_commodity, quantity_kg, grade,
                asking_rate_per_kg, location_name, district, village_note, harvest_date, lat, lng,
                hours_since_harvest, storage_note, photo_data_url, is_demo, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'AVAILABLE')
            """,
            (
                data["farmer_name"],
                data["farmer_phone"],
                data["crop_name"],
                norm_crop,
                data["quantity_kg"],
                data["grade"],
                data["asking_rate_per_kg"],
                data["location_name"],
                district,
                data.get("village_note", ""),
                harvest_date,
                coords["lat"],
                coords["lng"],
                data.get("hours_since_harvest", 2.0),
                data.get("storage_note", ""),
                data.get("photo_data_url", ""),
            ),
        )
        conn.execute(
            "INSERT INTO notifications (target_role, title, message, notif_type) VALUES (?, ?, ?, ?)",
            (
                "buyer",
                f"New {norm_crop} Listing in {data['location_name']}",
                f"{data['farmer_name']} listed {data['quantity_kg']} kg (Grade {data['grade']}) at ₹{data['asking_rate_per_kg']}/kg.",
                "listing",
            ),
        )
        row = conn.execute("SELECT * FROM farmer_listings WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row)


def set_listing_status(listing_id: int, status: str) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        conn.execute("UPDATE farmer_listings SET status = ? WHERE id = ?", (status, listing_id))
        row = conn.execute("SELECT * FROM farmer_listings WHERE id = ?", (listing_id,)).fetchone()
    return dict(row) if row else None


def remove_farmer_listing(listing_id: int) -> bool:
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM farmer_listings WHERE id = ?", (listing_id,))
    return cur.rowcount > 0


def fetch_buyer_requirements() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM buyer_requirements ORDER BY id DESC").fetchall()
    return [dict(r) for r in rows]


def insert_buyer_requirement(data: Dict[str, Any]) -> Dict[str, Any]:
    coords = ORIGIN_HUBS.get(data["location_name"], ORIGIN_HUBS["Bengaluru"])
    district = data.get("district") or coords["district"]
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO buyer_requirements (
                buyer_name, buyer_category, buyer_phone, location_name, district,
                crop_name, required_quantity_kg, acceptable_grade,
                max_price_per_kg, delivery_date, notes, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
            """,
            (
                data["buyer_name"],
                data["buyer_category"],
                data["buyer_phone"],
                data["location_name"],
                district,
                data["crop_name"],
                data["required_quantity_kg"],
                data["acceptable_grade"],
                data["max_price_per_kg"],
                data.get("delivery_date", "Today"),
                data.get("notes", ""),
            ),
        )
        row = conn.execute("SELECT * FROM buyer_requirements WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row)


def fetch_offers() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT
                o.*,
                COALESCE(fl.crop_name, 'Produce Lot') AS crop_name,
                COALESCE(fl.farmer_name, 'Farmer') AS farmer_name,
                COALESCE(fl.location_name, '') AS farmer_location
            FROM offers o
            LEFT JOIN farmer_listings fl ON fl.id = o.listing_id
            ORDER BY o.id DESC
            """
        ).fetchall()
    return [dict(r) for r in rows]


def insert_offer(data: Dict[str, Any]) -> Dict[str, Any]:
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO offers (
                listing_id, buyer_name, buyer_phone, buyer_location,
                offered_price_per_kg, quantity_kg, pickup_note, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')
            """,
            (
                data["listing_id"],
                data["buyer_name"],
                data["buyer_phone"],
                data["buyer_location"],
                data["offered_price_per_kg"],
                data["quantity_kg"],
                data.get("pickup_note", ""),
            ),
        )
        lot = conn.execute("SELECT crop_name, farmer_name FROM farmer_listings WHERE id = ?", (data["listing_id"],)).fetchone()
        crop_label = lot["crop_name"] if lot else "Produce"
        conn.execute(
            "INSERT INTO notifications (target_role, title, message, notif_type) VALUES (?, ?, ?, ?)",
            (
                "farmer",
                f"New Buyer Offer for {crop_label}",
                f"{data['buyer_name']} offered ₹{data['offered_price_per_kg']}/kg for {data['quantity_kg']} kg.",
                "offer",
            ),
        )
        row = conn.execute(
            """
            SELECT
                o.*,
                COALESCE(fl.crop_name, 'Produce Lot') AS crop_name,
                COALESCE(fl.farmer_name, 'Farmer') AS farmer_name,
                COALESCE(fl.location_name, '') AS farmer_location
            FROM offers o
            LEFT JOIN farmer_listings fl ON fl.id = o.listing_id
            WHERE o.id = ?
            """,
            (cur.lastrowid,),
        ).fetchone()
    return dict(row)


def set_offer_status(offer_id: int, status: str) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        conn.execute("UPDATE offers SET status = ? WHERE id = ?", (status, offer_id))
        row = conn.execute(
            """
            SELECT
                o.*,
                COALESCE(fl.crop_name, 'Produce Lot') AS crop_name,
                COALESCE(fl.farmer_name, 'Farmer') AS farmer_name,
                COALESCE(fl.location_name, '') AS farmer_location
            FROM offers o
            LEFT JOIN farmer_listings fl ON fl.id = o.listing_id
            WHERE o.id = ?
            """,
            (offer_id,),
        ).fetchone()
        if row and status == "ACCEPTED":
            existing_order = conn.execute("SELECT id FROM orders WHERE offer_id = ?", (offer_id,)).fetchone()
            if not existing_order:
                total = round(float(row["quantity_kg"]) * float(row["offered_price_per_kg"]), 2)
                conn.execute(
                    """
                    INSERT INTO orders (
                        listing_id, offer_id, crop_name, farmer_name, buyer_name,
                        quantity_kg, agreed_price_per_kg, total_amount_inr, pickup_note, status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED')
                    """,
                    (
                        row["listing_id"], offer_id, row["crop_name"], row["farmer_name"], row["buyer_name"],
                        row["quantity_kg"], row["offered_price_per_kg"], total, row["pickup_note"] or "",
                    ),
                )
            conn.execute(
                "INSERT INTO notifications (target_role, title, message, notif_type) VALUES (?, ?, ?, ?)",
                ("buyer", f"Offer Accepted: {row['crop_name']}", f"{row['farmer_name']} accepted your ₹{row['offered_price_per_kg']}/kg offer.", "order"),
            )
    return dict(row) if row else None


def fetch_orders() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM orders ORDER BY id DESC").fetchall()
    return [dict(r) for r in rows]


def set_order_status(order_id: int, status: str) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        conn.execute("UPDATE orders SET status = ? WHERE id = ?", (status, order_id))
        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    return dict(row) if row else None


def fetch_notifications(target_role: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_connection() as conn:
        if target_role:
            rows = conn.execute(
                "SELECT * FROM notifications WHERE target_role = ? ORDER BY id DESC LIMIT 20",
                (target_role,),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM notifications ORDER BY id DESC LIMIT 20").fetchall()
    return [dict(r) for r in rows]


def mark_notification_read(notif_id: int) -> bool:
    with get_connection() as conn:
        cur = conn.execute("UPDATE notifications SET is_read = 1 WHERE id = ?", (notif_id,))
    return cur.rowcount > 0


def get_language_preference(session_key: str = "default") -> str:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT language_code FROM language_preferences WHERE session_key = ?",
            (session_key,),
        ).fetchone()
    return row["language_code"] if row else "kn"


def set_language_preference(session_key: str, language_code: str) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO language_preferences (session_key, language_code, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(session_key) DO UPDATE SET language_code = excluded.language_code, updated_at = CURRENT_TIMESTAMP
            """,
            (session_key, language_code),
        )


def fetch_impact_summary() -> Dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT
                COUNT(*) AS total_rescues,
                COALESCE(SUM(quantity_kg), 0.0) AS total_kg_rescued,
                COALESCE(SUM(net_return_total), 0.0) AS total_net_recovery_inr,
                COALESCE(SUM(avoided_loss_total), 0.0) AS total_avoided_loss_inr
            FROM rescue_logs
            """
        ).fetchone()
    return dict(row)
