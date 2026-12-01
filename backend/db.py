"""SQLite database schema, broad commodity catalogue, historical price storage, and Market Watch persistence."""

import json
import os
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from freshness_engine import (
    SEED_CROP_METADATA,
    calculate_freshness_assessment,
    evaluate_freshness_alerts,
    resolve_metadata_for_crop,
)
from market_service import normalize_commodity
from market_watch import DEFAULT_THRESHOLDS, evaluate_market_watch_alerts
from supply_chain import (
    TRACKING_STAGES,
    compute_order_financials,
    evaluate_grade_from_criteria,
    generate_payment_signature,
    get_payment_secret,
    verify_payment_signature,
)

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

NOW_DT = datetime.now(timezone.utc)
NOW_ISO = NOW_DT.isoformat()
TODAY_DATE = NOW_ISO[:10]

# Broad multi-category agricultural commodity catalogue (expandable via POST /api/commodities)
SEED_COMMODITIES = [
    # Vegetables
    ("Tomato", "ಟೊಮೆಟೊ", "Vegetables", "₹/kg"),
    ("Spinach", "ಪಾಲಕ್ ಸೊಪ್ಪು", "Vegetables", "₹/kg"),
    ("Onion", "ಈರುಳ್ಳಿ", "Vegetables", "₹/kg"),
    ("Potato", "ಆಲೂಗಡ್ಡೆ", "Vegetables", "₹/kg"),
    ("Brinjal", "ಬದನೆಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Cabbage", "ಎಲೆಕೋಸು", "Vegetables", "₹/kg"),
    ("Cauliflower", "ಹೂಕೋಸು", "Vegetables", "₹/kg"),
    ("Carrot", "ಕ್ಯಾರೆಟ್", "Vegetables", "₹/kg"),
    ("Beans", "ಹುರುಳಿಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Green Chilli", "ಹಸಿರು ಮೆಣಸಿನಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Capsicum", "ದೊಡ್ಡ ಮೆಣಸಿನಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Cucumber", "ಸೌತೆಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Okra", "ಬೆಂಡೆಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Drumstick", "ನುಗ್ಗೆಕಾಯಿ", "Vegetables", "₹/kg"),
    ("Radish", "ಮೂಲಂಗಿ", "Vegetables", "₹/kg"),
    ("Beetroot", "ಬೀಟ್ರೂಟ್", "Vegetables", "₹/kg"),
    ("Bitter Gourd", "ಹಾಗಲಕಾಯಿ", "Vegetables", "₹/kg"),
    # Fruits
    ("Banana", "ಬಾಳೆಹಣ್ಣು", "Fruits", "₹/kg"),
    ("Mango", "ಮಾವಿನಹಣ್ಣು", "Fruits", "₹/kg"),
    ("Grapes", "ದ್ರಾಕ್ಷಿ", "Fruits", "₹/kg"),
    ("Pomegranate", "ದಾಳಿಂಬೆ", "Fruits", "₹/kg"),
    ("Papaya", "ಪಪ್ಪಾಯಿ", "Fruits", "₹/kg"),
    ("Watermelon", "ಕಲ್ಲಂಗಡಿ", "Fruits", "₹/kg"),
    ("Orange", "ಕಿತ್ತಳೆ", "Fruits", "₹/kg"),
    ("Apple", "ಸೇಬು", "Fruits", "₹/kg"),
    ("Guava", "ಸೀಬೆಹಣ್ಣು", "Fruits", "₹/kg"),
    # Flowers
    ("Chrysanthemum", "ಸೇವಂತಿಗೆ", "Flowers", "₹/kg"),
    ("Marigold", "ಚೆಂಡು ಹೂವು", "Flowers", "₹/kg"),
    ("Jasmine", "ಮಲ್ಲಿಗೆ", "Flowers", "₹/kg"),
    ("Rose", "ಗುಲಾಬಿ", "Flowers", "₹/kg"),
    ("Tuberose", "ಸುಗಂಧರಾಜ", "Flowers", "₹/kg"),
    # Grains & Cereals
    ("Rice", "ಭತ್ತ / ಅಕ್ಕಿ", "Grains & Cereals", "₹/kg"),
    ("Wheat", "ಗೋಧಿ", "Grains & Cereals", "₹/kg"),
    ("Maize", "ಮೆಕ್ಕೆಜೋಳ", "Grains & Cereals", "₹/kg"),
    ("Ragi", "ರಾಗಿ", "Grains & Cereals", "₹/kg"),
    ("Jowar", "ಜೋಳ", "Grains & Cereals", "₹/kg"),
    # Pulses & Spices
    ("Toor Dal", "ತೊಗರಿ ಬೇಳೆ", "Pulses & Spices", "₹/kg"),
    ("Green Gram", "ಹೆಸರು ಕಾಳು", "Pulses & Spices", "₹/kg"),
    ("Turmeric", "ಅರಿಶಿನ", "Pulses & Spices", "₹/kg"),
    ("Black Pepper", "ಕಾಳುಮೆಣಸು", "Pulses & Spices", "₹/kg"),
    ("Groundnut", "ಶೇಂಗಾ", "Pulses & Spices", "₹/kg"),
]


def _generate_demo_history() -> List[tuple]:
    """
    Generate realistic dated historical demonstration price observations (explicitly labeled
    'Demonstration Historical Dataset (Simulated)') across prominent Karnataka markets.
    Notice: some catalogue crops (e.g. Beetroot, Tuberose, Jowar, Black Pepper) are intentionally
    left without historical records to demonstrate honest missing-data handling.
    """
    trajectories = [
        # Tomato — Chikkaballapur APMC (sharp price crash over 14 days + arrival surge)
        ("Tomato", "Chikkaballapur APMC", "Chikkaballapur", [20.0, 19.0, 17.5, 16.0, 15.0, 13.5, 12.0, 11.0, 10.0, 9.0, 8.0, 7.2, 6.2, 4.5], [75, 78, 82, 85, 90, 95, 105, 112, 120, 130, 138, 148, 160, 185]),
        # Tomato — Bengaluru APMC (healthier spread)
        ("Tomato", "Bengaluru APMC", "Bengaluru", [22.0, 21.5, 20.0, 19.5, 18.5, 18.0, 17.0, 16.5, 16.0, 15.5, 15.0, 14.5, 14.0, 13.5], [115, 118, 120, 122, 125, 124, 128, 130, 132, 134, 135, 136, 138, 140]),
        # Tomato — Doddaballapur APMC (moderate decline)
        ("Tomato", "Doddaballapur APMC", "Bengaluru Rural", [19.0, 18.0, 17.0, 16.0, 15.5, 14.5, 13.5, 13.0, 12.0, 11.2, 10.5, 9.5, 8.8, 7.8], [62, 64, 65, 68, 70, 74, 76, 80, 82, 85, 88, 92, 96, 102]),
        # Spinach — Bengaluru APMC (prominent rising/healthy leafy crop example)
        ("Spinach", "Bengaluru APMC", "Bengaluru", [14.0, 14.5, 15.0, 15.0, 15.5, 16.0, 16.5, 17.0, 17.5, 18.0, 18.5, 19.0, 19.5, 20.5], [22, 21, 22, 20, 21, 19, 19, 18, 18, 17, 17, 16, 16, 15]),
        ("Spinach", "Chikkaballapur APMC", "Chikkaballapur", [12.0, 12.0, 12.5, 13.0, 13.0, 13.5, 14.0, 14.0, 14.5, 14.5, 15.0, 15.5, 16.0, 16.5], [11, 12, 11, 11, 10, 10, 11, 10, 10, 9, 9, 9, 8, 8]),
        # Chrysanthemum — Chikkaballapur APMC (signature crash to ₹1/kg)
        ("Chrysanthemum", "Chikkaballapur APMC", "Chikkaballapur", [15.0, 14.5, 14.0, 13.5, 12.0, 11.0, 9.5, 8.0, 6.5, 5.0, 3.8, 2.5, 1.8, 1.0], [14, 15, 15, 16, 18, 20, 22, 25, 28, 31, 35, 38, 40, 42.75]),
        ("Chrysanthemum", "KR Market Bengaluru", "Bengaluru", [18.0, 17.5, 17.0, 17.0, 16.5, 16.0, 15.5, 15.5, 15.0, 14.5, 14.0, 13.8, 13.5, 13.0], [28, 29, 30, 30, 31, 31, 32, 33, 34, 34, 35, 36, 37, 38]),
        ("Chrysanthemum", "Devanahalli Market", "Bengaluru Rural", [14.0, 13.5, 13.0, 12.8, 12.2, 11.8, 11.2, 10.8, 10.4, 10.0, 9.5, 9.2, 8.8, 8.5], [12, 12, 13, 13, 14, 14, 15, 15, 16, 16, 17, 17, 18, 18]),
        # Onion — Bengaluru & Chikkaballapur
        ("Onion", "Bengaluru APMC", "Bengaluru", [21.0, 20.5, 20.0, 19.5, 19.0, 19.0, 18.5, 18.5, 18.0, 18.0, 17.8, 17.5, 17.5, 17.5], [220, 222, 225, 228, 230, 232, 235, 238, 240, 244, 248, 252, 256, 260]),
        ("Onion", "Chikkaballapur APMC", "Chikkaballapur", [19.0, 18.5, 18.0, 18.0, 17.5, 17.0, 16.8, 16.5, 16.2, 16.0, 15.8, 15.5, 15.2, 15.0], [45, 46, 48, 48, 50, 52, 54, 55, 57, 58, 60, 62, 63, 65]),
        # Potato — Chikkaballapur & Bengaluru
        ("Potato", "Chikkaballapur APMC", "Chikkaballapur", [16.5, 16.5, 16.0, 16.0, 15.5, 15.5, 15.2, 15.0, 14.8, 14.5, 14.5, 14.2, 14.0, 14.0], [65, 66, 68, 70, 72, 73, 75, 77, 78, 80, 82, 84, 86, 88]),
        ("Potato", "Bengaluru APMC", "Bengaluru", [19.5, 19.5, 19.0, 19.0, 18.8, 18.8, 18.5, 18.5, 18.2, 18.2, 18.0, 18.0, 18.0, 18.0], [165, 168, 170, 172, 174, 176, 178, 180, 182, 184, 185, 187, 188, 190]),
        # Marigold & Jasmine & Rose
        ("Marigold", "Bengaluru Rural Hub", "Bengaluru Rural", [16.0, 15.5, 15.0, 14.5, 14.0, 13.5, 13.0, 12.5, 12.0, 11.8, 11.4, 11.0, 10.8, 10.5], [14, 15, 15, 16, 17, 17, 18, 19, 20, 21, 22, 23, 23, 24]),
        ("Jasmine", "Chikkaballapur Flower Market", "Chikkaballapur", [78.0, 76.0, 74.0, 72.0, 68.0, 65.0, 62.0, 58.0, 55.0, 52.0, 49.0, 47.0, 45.0, 44.0], [6.0, 6.2, 6.5, 6.8, 7.2, 7.5, 8.0, 8.5, 9.0, 9.5, 10.0, 10.4, 10.8, 11.0]),
        ("Rose", "KR Market Bengaluru", "Bengaluru", [48.0, 49.0, 50.0, 52.0, 54.0, 55.0, 56.0, 58.0, 60.0, 62.0, 64.0, 65.0, 67.0, 68.0], [10, 10, 10, 9.5, 9.5, 9.0, 9.0, 8.8, 8.5, 8.5, 8.2, 8.0, 7.8, 7.5]),
        # Cabbage, Carrot, Green Chilli
        ("Cabbage", "Doddaballapur APMC", "Bengaluru Rural", [11.0, 10.5, 10.2, 10.0, 9.5, 9.2, 8.8, 8.5, 8.0, 7.8, 7.5, 7.2, 7.0, 6.8], [32, 34, 35, 36, 38, 40, 42, 43, 45, 46, 48, 50, 52, 54]),
        ("Carrot", "Bengaluru APMC", "Bengaluru", [24.0, 24.5, 25.0, 25.5, 26.0, 26.5, 27.0, 27.5, 28.0, 28.5, 29.0, 29.5, 30.0, 31.0], [40, 39, 39, 38, 38, 37, 37, 36, 36, 35, 35, 34, 34, 33]),
        ("Green Chilli", "Kolar APMC", "Kolar", [36.0, 35.0, 34.0, 33.0, 32.0, 30.0, 29.0, 28.0, 27.5, 27.0, 26.5, 26.0, 25.5, 25.0], [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33]),
        # Fruits & Grains
        ("Banana", "Mandya APMC", "Mandya", [22.0, 22.5, 22.5, 23.0, 23.0, 23.5, 24.0, 24.0, 24.5, 25.0, 25.0, 25.5, 26.0, 26.5], [50, 50, 49, 49, 48, 48, 47, 47, 46, 46, 45, 45, 44, 44]),
        ("Mango", "Bengaluru APMC", "Bengaluru", [52.0, 53.0, 54.0, 54.5, 55.0, 56.0, 57.0, 58.0, 58.5, 59.0, 60.0, 61.0, 62.0, 63.0], [42, 41, 41, 40, 40, 39, 39, 38, 38, 37, 37, 36, 36, 35]),
        ("Grapes", "Chikkaballapur APMC", "Chikkaballapur", [68.0, 66.0, 65.0, 64.0, 62.0, 60.0, 58.0, 56.0, 55.0, 53.0, 51.0, 49.0, 47.0, 45.0], [28, 29, 30, 31, 32, 34, 35, 36, 38, 40, 41, 43, 44, 46]),
        ("Ragi", "Bengaluru APMC", "Bengaluru", [32.0, 32.0, 32.2, 32.5, 32.5, 32.8, 33.0, 33.0, 33.2, 33.5, 33.5, 33.8, 34.0, 34.0], [80, 80, 81, 80, 79, 80, 79, 78, 78, 77, 77, 76, 76, 75]),
    ]

    rows: List[tuple] = []
    for comm, market, district, prices, arrivals in trajectories:
        n = len(prices)
        for idx, modal in enumerate(prices):
            day_dt = NOW_DT - timedelta(days=(n - 1 - idx))
            p_date = day_dt.strftime("%Y-%m-%d")
            min_p = round(max(0.5, modal * 0.82), 2)
            max_p = round(modal * 1.18, 2)
            rows.append(
                (
                    comm,
                    market,
                    district,
                    "Karnataka",
                    p_date,
                    min_p,
                    max_p,
                    round(modal, 2),
                    float(arrivals[idx]),
                    "₹/kg",
                    "Demonstration Historical Dataset (Simulated)",
                    "simulated_demo",
                    0,
                    NOW_ISO,
                )
            )
    return rows


SEED_BUYERS = [
    ("Chikkaballapur Local Mandi", "Local Mandi", "Chikkaballapur", "Chikkaballapur", 13.4355, 77.7315, "chrysanthemum", json.dumps(["A", "B", "C"]), 1.0, 1, 5000.0, 1.0, 0.50, 0.02, 0.30, "+91 8156 200101", 1),
    ("Devanahalli Temple & Garland Collective", "Garland Manufacturer", "Devanahalli", "Bengaluru Rural", 13.2466, 77.7116, "chrysanthemum", json.dumps(["A", "B"]), 14.0, 0, 600.0, 4.0, 0.50, 0.02, 0.35, "+91 80 2768 1042", 1),
    ("KR Market Wholesale Florists", "Wholesale Florist", "Bengaluru", "Bengaluru", 12.9634, 77.5758, "chrysanthemum", json.dumps(["A", "B"]), 16.0, 0, 350.0, 6.0, 0.80, 0.03, 0.40, "+91 80 2670 4411", 1),
    ("Yelahanka Event Decorators Hub", "Event Decorator", "Yelahanka", "Bengaluru", 13.1007, 77.5963, "chrysanthemum", json.dumps(["A"]), 15.5, 0, 250.0, 8.0, 0.80, 0.02, 0.40, "+91 80 2846 0912", 1),
    ("Hosur Agarbatti & Natural Dye Unit", "Flower Processor", "Hosur", "Krishnagiri", 12.7409, 77.8253, "chrysanthemum", json.dumps(["A", "B", "C"]), 9.0, 1, 3000.0, 1.0, 0.30, 0.01, 0.15, "+91 4344 242190", 1),
    ("Tumakuru Flower Retailers Association", "Retail Florist", "Tumakuru", "Tumakuru", 13.3379, 77.1173, "chrysanthemum", json.dumps(["A", "B"]), 12.5, 0, 400.0, 5.0, 0.70, 0.02, 0.40, "+91 816 2278450", 1),
    ("Chikkaballapur Local Mandi (Tomato)", "Local Mandi", "Chikkaballapur", "Chikkaballapur", 13.4355, 77.7315, "tomato", json.dumps(["A", "B", "C"]), 4.0, 1, 8000.0, 1.0, 0.40, 0.02, 0.25, "+91 8156 200105", 1),
    ("Doddaballapur Crate Wholesalers", "Wholesaler", "Doddaballapur", "Bengaluru Rural", 13.2927, 77.5432, "tomato", json.dumps(["A", "B"]), 9.5, 0, 1800.0, 6.0, 0.65, 0.02, 0.35, "+91 80 2762 4110", 1),
    ("Hosur Tomato Pulp & Puree Plant", "Food Processor", "Hosur", "Krishnagiri", 12.7409, 77.8253, "tomato", json.dumps(["A", "B", "C"]), 10.0, 1, 6000.0, 2.0, 0.35, 0.01, 0.15, "+91 4344 276511", 1),
    ("Bengaluru Supermarket DC", "Retailer", "Bengaluru", "Bengaluru", 12.9716, 77.5946, "tomato", json.dumps(["A", "B"]), 14.5, 0, 1200.0, 12.0, 0.90, 0.03, 0.40, "+91 80 4112 0987", 1),
    ("Bengaluru Leafy Greens Retail Co-op", "Retailer", "Bengaluru", "Bengaluru", 12.9716, 77.5946, "spinach", json.dumps(["A", "B"]), 21.0, 0, 800.0, 4.0, 0.75, 0.02, 0.35, "+91 80 4112 0999", 1),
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
    """Create all BeleSiri tables, seed broad commodity catalogue & dated historical snapshots."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS commodities (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                kannada_name TEXT DEFAULT '',
                category TEXT NOT NULL,
                default_unit TEXT NOT NULL DEFAULT '₹/kg',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS market_price_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commodity TEXT NOT NULL,
                market_name TEXT NOT NULL,
                district TEXT NOT NULL,
                state TEXT NOT NULL DEFAULT 'Karnataka',
                price_date TEXT NOT NULL,
                min_price_per_kg REAL NOT NULL,
                max_price_per_kg REAL NOT NULL,
                modal_price_per_kg REAL NOT NULL,
                arrivals_tons REAL NOT NULL DEFAULT 0.0,
                unit_original TEXT NOT NULL DEFAULT '₹/kg',
                source TEXT NOT NULL,
                source_type TEXT NOT NULL,
                is_delayed INTEGER NOT NULL DEFAULT 0,
                last_updated TEXT NOT NULL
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

            CREATE TABLE IF NOT EXISTS market_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commodity TEXT NOT NULL,
                market_name TEXT NOT NULL,
                district TEXT NOT NULL,
                previous_price_per_kg REAL NOT NULL,
                latest_price_per_kg REAL NOT NULL,
                avg_7d_price_per_kg REAL NOT NULL,
                pct_change REAL NOT NULL,
                previous_date TEXT NOT NULL,
                latest_date TEXT NOT NULL,
                source TEXT NOT NULL,
                source_type TEXT NOT NULL,
                severity TEXT NOT NULL,
                downward_streak INTEGER NOT NULL DEFAULT 0,
                best_alternative_market TEXT DEFAULT '',
                best_alternative_price_per_kg REAL,
                matching_buyer_count INTEGER NOT NULL DEFAULT 0,
                summary_note TEXT NOT NULL,
                suggested_action TEXT NOT NULL,
                is_read INTEGER NOT NULL DEFAULT 0,
                is_demo_threshold INTEGER NOT NULL DEFAULT 1,
                evaluated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS market_watch_preferences (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_key TEXT UNIQUE NOT NULL,
                followed_crops_json TEXT NOT NULL DEFAULT '[]',
                followed_markets_json TEXT NOT NULL DEFAULT '[]',
                watch_pct REAL NOT NULL DEFAULT 5.0,
                significant_pct REAL NOT NULL DEFAULT 10.0,
                critical_pct REAL NOT NULL DEFAULT 20.0,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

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

            CREATE TABLE IF NOT EXISTS user_roles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                role_key TEXT UNIQUE NOT NULL,
                display_name TEXT NOT NULL,
                permissions_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS collection_hubs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                hub_code TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                district TEXT NOT NULL,
                address TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                operating_hours TEXT NOT NULL,
                contact_phone TEXT NOT NULL,
                operator_name TEXT NOT NULL,
                supported_commodities_json TEXT NOT NULL,
                daily_capacity_kg REAL NOT NULL,
                available_capacity_kg REAL NOT NULL,
                storage_capacity_kg REAL NOT NULL,
                has_cold_storage INTEGER NOT NULL DEFAULT 0,
                has_sorting_grading INTEGER NOT NULL DEFAULT 1,
                status TEXT NOT NULL DEFAULT 'AVAILABLE',
                incoming_stock_kg REAL NOT NULL DEFAULT 0.0,
                outgoing_stock_kg REAL NOT NULL DEFAULT 0.0
            );

            CREATE TABLE IF NOT EXISTS hub_inventory (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                hub_id INTEGER NOT NULL,
                listing_id INTEGER NOT NULL,
                commodity TEXT NOT NULL,
                quantity_kg REAL NOT NULL,
                grade TEXT DEFAULT 'PENDING',
                stock_status TEXT NOT NULL DEFAULT 'RECEIVED',
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS hub_bookings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                booking_code TEXT UNIQUE NOT NULL,
                hub_id INTEGER NOT NULL,
                listing_id INTEGER NOT NULL,
                farmer_name TEXT NOT NULL,
                commodity TEXT NOT NULL,
                quantity_kg REAL NOT NULL,
                scheduled_slot TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'SCHEDULED',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS quality_inspections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                inspection_code TEXT UNIQUE NOT NULL,
                listing_id INTEGER NOT NULL,
                hub_id INTEGER NOT NULL,
                commodity TEXT NOT NULL,
                quantity_received_kg REAL NOT NULL,
                condition TEXT NOT NULL,
                freshness TEXT NOT NULL,
                size_uniformity TEXT NOT NULL,
                colour_appearance TEXT NOT NULL,
                visible_damage_pct REAL NOT NULL,
                spoilage_pct REAL NOT NULL,
                moisture_pct REAL,
                criteria_used_json TEXT NOT NULL,
                assigned_grade TEXT NOT NULL,
                inspection_status TEXT NOT NULL,
                photo_data_url TEXT DEFAULT '',
                inspector_name TEXT NOT NULL,
                notes TEXT DEFAULT '',
                buyer_decision TEXT NOT NULL DEFAULT 'PENDING',
                buyer_reason TEXT DEFAULT '',
                inspected_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS quality_audit_trail (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                inspection_id INTEGER NOT NULL,
                listing_id INTEGER NOT NULL,
                actor_role TEXT NOT NULL,
                actor_name TEXT NOT NULL,
                action TEXT NOT NULL,
                details TEXT DEFAULT '',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS consignment_tracking (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                tracking_id TEXT NOT NULL,
                stage_index INTEGER NOT NULL,
                stage_key TEXT NOT NULL,
                stage_label TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                actor_name TEXT NOT NULL,
                location_name TEXT NOT NULL,
                notes TEXT DEFAULT '',
                photo_data_url TEXT DEFAULT '',
                next_expected_action TEXT DEFAULT '',
                is_demo INTEGER NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS shipment_locations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                tracking_id TEXT NOT NULL,
                mode TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                location_label TEXT NOT NULL,
                speed_kmh REAL NOT NULL DEFAULT 35.0,
                driver_name TEXT NOT NULL,
                eta_minutes INTEGER NOT NULL DEFAULT 45,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS payments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                payment_ref TEXT UNIQUE NOT NULL,
                order_id INTEGER NOT NULL,
                listing_id INTEGER NOT NULL,
                buyer_name TEXT NOT NULL,
                farmer_name TEXT NOT NULL,
                quantity_kg REAL NOT NULL,
                price_per_kg REAL NOT NULL,
                gross_amount_inr REAL NOT NULL,
                transport_fee_inr REAL NOT NULL,
                handling_fee_inr REAL NOT NULL,
                commission_inr REAL NOT NULL,
                other_charges_inr REAL NOT NULL,
                net_farmer_payout_inr REAL NOT NULL,
                payment_method TEXT NOT NULL,
                gateway_mode TEXT NOT NULL,
                gateway_order_id TEXT NOT NULL,
                gateway_payment_id TEXT DEFAULT '',
                upi_vpa_masked TEXT NOT NULL,
                upi_intent_uri TEXT NOT NULL,
                status TEXT NOT NULL,
                is_simulated INTEGER NOT NULL DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                verified_at TEXT
            );

            CREATE TABLE IF NOT EXISTS payment_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                payment_id INTEGER NOT NULL,
                event_type TEXT NOT NULL,
                signature_verified INTEGER NOT NULL DEFAULT 0,
                payload_summary TEXT DEFAULT '',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS transaction_receipts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                receipt_number TEXT UNIQUE NOT NULL,
                payment_id INTEGER NOT NULL,
                order_id INTEGER NOT NULL,
                listing_id INTEGER NOT NULL,
                tracking_id TEXT NOT NULL,
                issued_to_farmer TEXT NOT NULL,
                issued_to_buyer TEXT NOT NULL,
                gross_amount_inr REAL NOT NULL,
                deductions_inr REAL NOT NULL,
                net_farmer_payout_inr REAL NOT NULL,
                gateway_mode TEXT NOT NULL,
                is_simulated INTEGER NOT NULL DEFAULT 1,
                issued_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS crop_images (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER,
                image_role TEXT NOT NULL DEFAULT 'farmer_upload',
                angle_label TEXT NOT NULL DEFAULT 'Front / Top View',
                image_data_url TEXT NOT NULL,
                width INTEGER DEFAULT 0,
                height INTEGER DEFAULT 0,
                uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS crop_recognition_results (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER,
                model_name TEXT NOT NULL,
                model_version TEXT NOT NULL,
                runtime TEXT NOT NULL,
                detected_crop TEXT NOT NULL,
                evaluated_for_crop TEXT NOT NULL,
                detected_variety TEXT DEFAULT 'Unknown / Standard',
                candidate_crops_json TEXT NOT NULL,
                secondary_commodities_json TEXT NOT NULL DEFAULT '[]',
                confidence REAL NOT NULL,
                uncertain INTEGER NOT NULL DEFAULT 0,
                manual_inspection_recommended INTEGER NOT NULL DEFAULT 1,
                farmer_confirmed_crop TEXT DEFAULT '',
                farmer_corrected INTEGER NOT NULL DEFAULT 0,
                recommendation TEXT DEFAULT '',
                disclaimer TEXT NOT NULL,
                analyzed_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS visual_defect_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                recognition_id INTEGER NOT NULL,
                listing_id INTEGER,
                commodity TEXT NOT NULL,
                visible_condition TEXT NOT NULL,
                estimated_visual_quality TEXT NOT NULL,
                preliminary_grade TEXT,
                visible_defects_json TEXT NOT NULL,
                estimated_damage_pct REAL,
                pixel_metrics_json TEXT NOT NULL,
                evaluation_criteria_json TEXT NOT NULL,
                image_quality_ok INTEGER NOT NULL DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS crop_metadata (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commodity TEXT UNIQUE NOT NULL,
                variety TEXT NOT NULL,
                category TEXT NOT NULL,
                ambient_min_hours REAL NOT NULL,
                ambient_max_hours REAL NOT NULL,
                cold_min_hours REAL NOT NULL,
                cold_max_hours REAL NOT NULL,
                recommended_temp_min_c REAL NOT NULL,
                recommended_temp_max_c REAL NOT NULL,
                recommended_humidity_min_pct REAL NOT NULL,
                recommended_humidity_max_pct REAL NOT NULL,
                storage_type TEXT NOT NULL,
                perishability_tier TEXT NOT NULL,
                respiration_behavior TEXT NOT NULL,
                source_reference TEXT NOT NULL,
                conditions_and_limitations TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS harvest_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER UNIQUE NOT NULL,
                crop_name TEXT NOT NULL,
                variety TEXT DEFAULT '',
                harvest_datetime TEXT NOT NULL,
                listed_datetime TEXT NOT NULL,
                collection_datetime TEXT DEFAULT '',
                maturity_stage TEXT DEFAULT 'Market Mature',
                packaging_type TEXT DEFAULT '',
                notes TEXT DEFAULT '',
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS storage_conditions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                hub_id INTEGER,
                storage_type TEXT NOT NULL,
                temperature_c REAL,
                humidity_pct REAL,
                packaging_type TEXT DEFAULT '',
                sensor_or_manual TEXT NOT NULL DEFAULT 'MANUAL_LOGGED',
                recorded_by TEXT NOT NULL,
                notes TEXT DEFAULT '',
                recorded_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS freshness_assessments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                stage_key TEXT NOT NULL,
                remaining_min_hours REAL NOT NULL,
                remaining_max_hours REAL NOT NULL,
                estimated_usable_window_text TEXT NOT NULL,
                freshness_status TEXT NOT NULL,
                spoilage_risk TEXT NOT NULL,
                confidence_level TEXT NOT NULL,
                deteriorating_faster INTEGER NOT NULL DEFAULT 0,
                recommended_action TEXT NOT NULL,
                inputs_used_json TEXT NOT NULL,
                missing_inputs_json TEXT NOT NULL,
                explanation TEXT NOT NULL,
                assessed_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS spoilage_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                tracking_id TEXT NOT NULL,
                commodity TEXT NOT NULL,
                alert_type TEXT NOT NULL,
                severity TEXT NOT NULL,
                freshness_status TEXT NOT NULL,
                reason TEXT NOT NULL,
                recommended_action TEXT NOT NULL,
                data_snapshot_json TEXT NOT NULL,
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS inspection_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                event_source TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                actor_name TEXT NOT NULL,
                summary TEXT NOT NULL,
                grade_snapshot TEXT DEFAULT '',
                details_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        _ensure_column(conn, "farmer_listings", "tracking_id", "TEXT DEFAULT ''")
        _ensure_column(conn, "farmer_listings", "assigned_hub_id", "INTEGER")
        _ensure_column(conn, "farmer_listings", "current_stage", "TEXT DEFAULT 'PRODUCE_LISTED'")

        # Seed broad commodity catalogue
        if conn.execute("SELECT COUNT(*) FROM commodities").fetchone()[0] == 0:
            conn.executemany(
                "INSERT OR IGNORE INTO commodities (name, kannada_name, category, default_unit) VALUES (?, ?, ?, ?)",
                SEED_COMMODITIES,
            )

        # Seed dated historical observations & latest summary rows
        if conn.execute("SELECT COUNT(*) FROM market_price_history").fetchone()[0] == 0:
            hist_rows = _generate_demo_history()
            conn.executemany(
                """
                INSERT INTO market_price_history (
                    commodity, market_name, district, state, price_date,
                    min_price_per_kg, max_price_per_kg, modal_price_per_kg,
                    arrivals_tons, unit_original, source, source_type, is_delayed, last_updated
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                hist_rows,
            )

            # Sync latest market_prices table directly from history
            pairs = conn.execute(
                "SELECT DISTINCT commodity, market_name FROM market_price_history"
            ).fetchall()
            for pair in pairs:
                rows = conn.execute(
                    "SELECT * FROM market_price_history WHERE commodity = ? AND market_name = ? ORDER BY price_date ASC, id ASC",
                    (pair["commodity"], pair["market_name"]),
                ).fetchall()
                latest = rows[-1]
                prev = rows[-2] if len(rows) >= 2 else latest
                avg_arr = sum(float(r["arrivals_tons"]) for r in rows) / len(rows)
                arr_ratio = float(latest["arrivals_tons"]) / avg_arr if avg_arr > 0 else 1.0
                demand_idx = max(0.18, min(0.85, round(0.85 - max(0.0, arr_ratio - 1.0) * 0.45, 2)))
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
                        latest["commodity"], latest["market_name"], latest["district"], latest["state"],
                        latest["min_price_per_kg"], latest["max_price_per_kg"],
                        latest["modal_price_per_kg"], prev["modal_price_per_kg"],
                        latest["price_date"], latest["arrivals_tons"], round(avg_arr, 2), demand_idx,
                        latest["source"], latest["source_type"], latest["last_updated"],
                    ),
                )

        if conn.execute("SELECT COUNT(*) FROM farmers").fetchone()[0] == 0:
            conn.executemany(
                "INSERT INTO farmers (name, phone, district, village, preferred_language) VALUES (?, ?, ?, ?, ?)",
                [
                    ("Ramesh Gowda", "+91 98451 22310", "Chikkaballapur", "Nandi Cross", "kn"),
                    ("Manjunath Reddy", "+91 97410 66204", "Bengaluru Rural", "Vijayapura Road, Devanahalli", "kn"),
                ],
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
                ("Lakshmi Narayana", "+91 99002 41875", "Tomato", "Tomato", 1200.0, "B", 6.5, "Doddaballapur", "Bengaluru Rural", "Tubagere Hobli", TODAY_DATE, 13.2927, 77.5432, 4.0, "Plastic crates ready for pickup", "", 1, "AVAILABLE"),
                ("Shantamma", "+91 96114 33890", "Spinach", "Spinach", 250.0, "A", 18.0, "Devanahalli", "Bengaluru Rural", "Avathi", TODAY_DATE, 13.2466, 77.7116, 1.5, "Moist gunny cloth bundles", "", 1, "AVAILABLE"),
                ("Savitha Devi", "+91 94482 19532", "Onion", "Onion", 1800.0, "A", 16.0, "Chikkaballapur", "Chikkaballapur", "Sidlaghatta Cross", TODAY_DATE, 13.4355, 77.7315, 10.0, "Dry gunny sacks in barn", "", 1, "AVAILABLE"),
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
                    ("Bengaluru Leafy Greens Retail Co-op", "Retailer", "+91 80 4112 0999", "Bengaluru", "Bengaluru", "Spinach", 300.0, "A", 21.0, "Today", "Fresh morning harvest", 1),
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM market_watch_preferences").fetchone()[0] == 0:
            conn.execute(
                """
                INSERT INTO market_watch_preferences (
                    session_key, followed_crops_json, followed_markets_json,
                    watch_pct, significant_pct, critical_pct
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    "default",
                    json.dumps(["Tomato", "Chrysanthemum", "Spinach"]),
                    json.dumps(["Chikkaballapur APMC", "Bengaluru APMC"]),
                    5.0,
                    10.0,
                    20.0,
                ),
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

        if conn.execute("SELECT COUNT(*) FROM user_roles").fetchone()[0] == 0:
            conn.executemany(
                "INSERT INTO user_roles (role_key, display_name, permissions_json) VALUES (?, ?, ?)",
                [
                    ("farmer", "Farmer", json.dumps(["create_listing", "book_hub", "accept_offer", "view_tracking", "view_payments"])),
                    ("buyer", "Buyer", json.dumps(["browse_produce", "post_demand", "make_offer", "quality_decision", "create_payment", "view_tracking"])),
                    ("hub_operator", "Hub Operator / Inspector", json.dumps(["receive_stock", "inspect_quality", "assign_grade", "update_tracking", "update_shipment", "manage_hub_capacity"])),
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM collection_hubs").fetchone()[0] == 0:
            seed_hubs = [
                ("HUB-CBP-01", "Chikkaballapur Agri-Rescue Hub", "Chikkaballapur", "APMC Yard Road, Chikkaballapur 562101", 13.4355, 77.7315, "05:30 AM – 08:30 PM", "+91 8156 270110", "Nagaraj Rao", json.dumps(["Tomato", "Chrysanthemum", "Onion", "Potato", "Jasmine", "Marigold", "Spinach"]), 8000.0, 5200.0, 12000.0, 1, 1, "HIGH_CAPACITY", 2800.0, 1900.0),
                ("HUB-DEV-02", "Devanahalli Flower & Produce Hub", "Bengaluru Rural", "NH-44 Bypass, Devanahalli 562110", 13.2466, 77.7116, "05:00 AM – 09:00 PM", "+91 80 2768 3311", "Kavitha Hegde", json.dumps(["Chrysanthemum", "Marigold", "Jasmine", "Spinach", "Tomato", "Potato", "Rose"]), 5000.0, 3100.0, 7500.0, 1, 1, "AVAILABLE", 1900.0, 1400.0),
                ("HUB-DDB-03", "Doddaballapur Rural Sorting Hub", "Bengaluru Rural", "Tubagere Road, Doddaballapur 561203", 13.2927, 77.5432, "06:00 AM – 07:00 PM", "+91 80 2762 9045", "Prashanth K", json.dumps(["Tomato", "Cabbage", "Onion", "Potato", "Spinach"]), 4000.0, 450.0, 5000.0, 0, 1, "NEARLY_FULL", 3550.0, 2900.0),
                ("HUB-BLR-04", "Bengaluru KR Market Distribution Terminal", "Bengaluru", "Yeshwanthpur – KR Corridor, Bengaluru 560022", 12.9716, 77.5946, "04:00 AM – 10:00 PM", "+91 80 2670 8822", "Suresh Babu", json.dumps(["All"]), 10000.0, 6800.0, 15000.0, 1, 1, "HIGH_CAPACITY", 3200.0, 2850.0),
                ("HUB-KLR-05", "Kolar Cold-Chain Collection Centre", "Kolar", "NH-75 APMC Link, Kolar 563101", 13.1362, 78.1291, "Maintenance Today", "+91 8152 224500", "Deepak M", json.dumps(["Tomato", "Mango", "Onion", "Potato"]), 6000.0, 0.0, 8000.0, 1, 1, "UNAVAILABLE", 0.0, 0.0),
            ]
            conn.executemany(
                """
                INSERT INTO collection_hubs (
                    hub_code, name, district, address, lat, lng, operating_hours,
                    contact_phone, operator_name, supported_commodities_json,
                    daily_capacity_kg, available_capacity_kg, storage_capacity_kg,
                    has_cold_storage, has_sorting_grading, status, incoming_stock_kg, outgoing_stock_kg
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_hubs,
            )

        listings_no_trk = conn.execute("SELECT id, farmer_name, location_name, crop_name, quantity_kg FROM farmer_listings WHERE tracking_id IS NULL OR tracking_id = ''").fetchall()
        for lot in listings_no_trk:
            trk = f"BS-TRK-{lot['id']:04d}"
            conn.execute("UPDATE farmer_listings SET tracking_id = ?, assigned_hub_id = 1 WHERE id = ?", (trk, lot["id"]))
            if conn.execute("SELECT COUNT(*) FROM consignment_tracking WHERE listing_id = ?", (lot["id"],)).fetchone()[0] == 0:
                conn.execute(
                    """
                    INSERT INTO consignment_tracking (
                        listing_id, tracking_id, stage_index, stage_key, stage_label,
                        actor_role, actor_name, location_name, notes, next_expected_action, is_demo
                    ) VALUES (?, ?, 1, 'PRODUCE_LISTED', 'Produce Listed', 'farmer', ?, ?, ?, ?, 1)
                    """,
                    (lot["id"], trk, lot["farmer_name"], lot["location_name"], f"Listed {lot['quantity_kg']} kg {lot['crop_name']}", "Schedule collection slot at a nearby BeleSiri Hub"),
                )

        if conn.execute("SELECT COUNT(*) FROM quality_inspections").fetchone()[0] == 0:
            conn.execute(
                """
                INSERT INTO quality_inspections (
                    inspection_code, listing_id, hub_id, commodity, quantity_received_kg,
                    condition, freshness, size_uniformity, colour_appearance,
                    visible_damage_pct, spoilage_pct, moisture_pct, criteria_used_json,
                    assigned_grade, inspection_status, inspector_name, notes, buyer_decision
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "BS-QC-0001", 3, 1, "Tomato", 500.0, "Good", "High", "Uniform medium",
                    "Bright red ripeness", 2.0, 0.5, 92.0,
                    json.dumps({"standard": "Tomato Vegetables Thresholds", "max_damage_a": 3.0}),
                    "A", "PASSED", "Nagaraj Rao (Demo Hub Operator)",
                    "Illustrative demonstration inspection report for 500 kg Tomato consignment.",
                    "PENDING",
                ),
            )
            conn.execute(
                "INSERT INTO quality_audit_trail (inspection_id, listing_id, actor_role, actor_name, action, details) VALUES (1, 3, 'hub_operator', 'Nagaraj Rao', 'INSPECTION_RECORDED', 'Assigned Grade A (Passed) on demonstration lot')"
            )

        if conn.execute("SELECT COUNT(*) FROM hub_inventory").fetchone()[0] == 0:
            conn.executemany(
                "INSERT INTO hub_inventory (hub_id, listing_id, commodity, quantity_kg, grade, stock_status) VALUES (?, ?, ?, ?, ?, ?)",
                [
                    (1, 1, "Chrysanthemum", 500.0, "B", "GRADED"),
                    (1, 3, "Tomato", 500.0, "A", "GRADED"),
                    (2, 2, "Marigold", 350.0, "A", "RECEIVED"),
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM shipment_locations").fetchone()[0] == 0:
            conn.execute(
                """
                INSERT INTO shipment_locations (
                    listing_id, tracking_id, mode, lat, lng, location_label, speed_kmh, driver_name, eta_minutes
                ) VALUES (?, ?, 'MANUAL_MILESTONE', ?, ?, ?, ?, ?, ?)
                """,
                (1, "BS-TRK-0001", 13.2466, 77.7116, "Devanahalli Hub Staging Bay (Demo Milestone)", 0.0, "Manju Logistics", 35),
            )

        if conn.execute("SELECT COUNT(*) FROM crop_metadata").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO crop_metadata (
                    commodity, variety, category, ambient_min_hours, ambient_max_hours,
                    cold_min_hours, cold_max_hours, recommended_temp_min_c, recommended_temp_max_c,
                    recommended_humidity_min_pct, recommended_humidity_max_pct, storage_type,
                    perishability_tier, respiration_behavior, source_reference, conditions_and_limitations
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        m["commodity"], m["variety"], m["category"], m["ambient_min_hours"],
                        m["ambient_max_hours"], m["cold_min_hours"], m["cold_max_hours"],
                        m["recommended_temp_min_c"], m["recommended_temp_max_c"],
                        m["recommended_humidity_min_pct"], m["recommended_humidity_max_pct"],
                        m["storage_type"], m["perishability_tier"], m["respiration_behavior"],
                        m["source_reference"], m["conditions_and_limitations"],
                    )
                    for m in SEED_CROP_METADATA
                ],
            )

        # Ensure every seeded listing has a harvest_record
        lots_all = conn.execute("SELECT * FROM farmer_listings").fetchall()
        for lot in lots_all:
            if conn.execute("SELECT COUNT(*) FROM harvest_records WHERE listing_id = ?", (lot["id"],)).fetchone()[0] == 0:
                hrs = float(lot["hours_since_harvest"] or 2.0)
                h_dt = (NOW_DT - timedelta(hours=hrs)).isoformat()
                conn.execute(
                    """
                    INSERT INTO harvest_records (
                        listing_id, crop_name, variety, harvest_datetime, listed_datetime,
                        maturity_stage, packaging_type, notes
                    ) VALUES (?, ?, 'Standard', ?, ?, 'Market Mature', ?, 'Seeded demonstration harvest record')
                    """,
                    (lot["id"], lot["normalized_commodity"] or lot["crop_name"], h_dt, NOW_ISO, lot["storage_note"] or "Ventilated crates"),
                )

    # Seed initial freshness assessments & spoilage alerts for demo lots cleanly
    with get_connection() as conn:
        need_freshness = conn.execute("SELECT COUNT(*) FROM freshness_assessments").fetchone()[0] == 0
    if need_freshness:
        for l_row in fetch_farmer_listings(include_sold=True):
            reassess_listing_freshness(
                listing_id=int(l_row["id"]),
                stage_key=l_row.get("current_stage") or "PRODUCE_LISTED",
                actor_role="system",
                actor_name="BeleSiri Freshness Monitor",
                notes="Initial crop-specific post-harvest freshness baseline (sample data)",
            )

    # Run initial Market Watch evaluation if no alerts stored yet
    if len(fetch_market_alerts(include_read=True)) == 0:
        run_and_store_market_watch()


# --- Commodity Catalogue & Historical Market Queries ---


def fetch_commodities(search: Optional[str] = None, category: Optional[str] = None) -> List[Dict[str, Any]]:
    clauses = ["c.is_active = 1"]
    params: List[Any] = []
    if search:
        clauses.append("(LOWER(c.name) LIKE ? OR LOWER(c.kannada_name) LIKE ?)")
        pattern = f"%{search.strip().lower()}%"
        params.extend([pattern, pattern])
    if category and category.lower() != "all":
        clauses.append("LOWER(c.category) = LOWER(?)")
        params.append(category.strip())
    where = "WHERE " + " AND ".join(clauses)

    with get_connection() as conn:
        rows = conn.execute(f"SELECT c.* FROM commodities c {where} ORDER BY c.category, c.name", params).fetchall()
        latest_prices = conn.execute("SELECT * FROM market_prices ORDER BY id").fetchall()

    by_comm: Dict[str, List[Dict[str, Any]]] = {}
    for mp in latest_prices:
        by_comm.setdefault(mp["commodity"].lower(), []).append(dict(mp))

    out: List[Dict[str, Any]] = []
    for r in rows:
        item = dict(r)
        matches = by_comm.get(r["name"].lower(), [])
        if matches:
            rep = matches[0]
            modal = float(rep["modal_price_per_kg"])
            prev = float(rep["prev_modal_price_per_kg"] or modal)
            chg = round(((modal - prev) / prev) * 100.0, 1) if prev > 0 else 0.0
            trend = "DOWN" if chg <= -5 else "UP" if chg >= 5 else "STABLE"
            item.update(
                {
                    "has_market_data": True,
                    "latest_modal_price_per_kg": modal,
                    "latest_market_name": rep["market_name"],
                    "latest_change_pct": chg,
                    "latest_trend": trend,
                    "source_type": rep["source_type"],
                }
            )
        else:
            item.update(
                {
                    "has_market_data": False,
                    "latest_modal_price_per_kg": None,
                    "latest_market_name": None,
                    "latest_change_pct": None,
                    "latest_trend": None,
                    "source_type": None,
                }
            )
        out.append(item)
    return out


def insert_commodity(data: Dict[str, Any]) -> Dict[str, Any]:
    norm_name = normalize_commodity(data["name"])
    with get_connection() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO commodities (name, kannada_name, category, default_unit) VALUES (?, ?, ?, ?)",
            (norm_name, data.get("kannada_name", ""), data["category"], data.get("default_unit", "₹/kg")),
        )
        row = conn.execute("SELECT * FROM commodities WHERE LOWER(name) = LOWER(?)", (norm_name,)).fetchone()
    res = dict(row)
    res.update(
        {
            "has_market_data": False,
            "latest_modal_price_per_kg": None,
            "latest_market_name": None,
            "latest_change_pct": None,
            "latest_trend": None,
            "source_type": None,
        }
    )
    return res


def fetch_price_history(
    commodity: Optional[str] = None,
    market_name: Optional[str] = None,
    days: int = 30,
) -> List[Dict[str, Any]]:
    clauses: List[str] = []
    params: List[Any] = []
    if commodity:
        clauses.append("LOWER(commodity) = LOWER(?)")
        params.append(normalize_commodity(commodity))
    if market_name and market_name.lower() != "all":
        clauses.append("LOWER(market_name) = LOWER(?)")
        params.append(market_name.strip())
    if days > 0:
        cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")
        clauses.append("price_date >= ?")
        params.append(cutoff)

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        rows = conn.execute(
            f"SELECT * FROM market_price_history {where} ORDER BY price_date ASC, id ASC",
            params,
        ).fetchall()
    return [dict(r) for r in rows]


def upsert_market_prices(rows: List[Dict[str, Any]]) -> int:
    if not rows:
        return 0
    with get_connection() as conn:
        for r in rows:
            # Ensure commodity exists in dynamic catalogue
            conn.execute(
                "INSERT OR IGNORE INTO commodities (name, kannada_name, category, default_unit) VALUES (?, '', 'Imported', '₹/kg')",
                (r["commodity"],),
            )
            # Append/update dated history observation
            hist_exists = conn.execute(
                "SELECT id FROM market_price_history WHERE LOWER(commodity) = LOWER(?) AND LOWER(market_name) = LOWER(?) AND price_date = ?",
                (r["commodity"], r["market_name"], r["price_date"]),
            ).fetchone()
            if hist_exists:
                conn.execute(
                    """
                    UPDATE market_price_history SET
                        min_price_per_kg = ?, max_price_per_kg = ?, modal_price_per_kg = ?,
                        arrivals_tons = ?, unit_original = ?, source = ?, source_type = ?, is_delayed = ?, last_updated = ?
                    WHERE id = ?
                    """,
                    (
                        r["min_price_per_kg"], r["max_price_per_kg"], r["modal_price_per_kg"],
                        r["arrivals_tons"], r.get("unit_original", "₹/kg"), r["source"],
                        r["source_type"], r.get("is_delayed", 0), r["last_updated"], hist_exists["id"],
                    ),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO market_price_history (
                        commodity, market_name, district, state, price_date,
                        min_price_per_kg, max_price_per_kg, modal_price_per_kg,
                        arrivals_tons, unit_original, source, source_type, is_delayed, last_updated
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        r["commodity"], r["market_name"], r["district"], r["state"], r["price_date"],
                        r["min_price_per_kg"], r["max_price_per_kg"], r["modal_price_per_kg"],
                        r["arrivals_tons"], r.get("unit_original", "₹/kg"), r["source"],
                        r["source_type"], r.get("is_delayed", 0), r["last_updated"],
                    ),
                )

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


# --- Market Watch Alerts & Preferences ---


def get_market_watch_preferences(session_key: str = "default") -> Dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM market_watch_preferences WHERE session_key = ?",
            (session_key,),
        ).fetchone()
    if not row:
        return {
            "followed_crops": ["Tomato", "Chrysanthemum", "Spinach"],
            "followed_markets": ["Chikkaballapur APMC", "Bengaluru APMC"],
            **DEFAULT_THRESHOLDS,
            "updated_at": NOW_ISO,
        }
    return {
        "followed_crops": json.loads(row["followed_crops_json"]),
        "followed_markets": json.loads(row["followed_markets_json"]),
        "watch_pct": row["watch_pct"],
        "significant_pct": row["significant_pct"],
        "critical_pct": row["critical_pct"],
        "updated_at": str(row["updated_at"]),
    }


def save_market_watch_preferences(data: Dict[str, Any], session_key: str = "default") -> Dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO market_watch_preferences (
                session_key, followed_crops_json, followed_markets_json,
                watch_pct, significant_pct, critical_pct, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(session_key) DO UPDATE SET
                followed_crops_json = excluded.followed_crops_json,
                followed_markets_json = excluded.followed_markets_json,
                watch_pct = excluded.watch_pct,
                significant_pct = excluded.significant_pct,
                critical_pct = excluded.critical_pct,
                updated_at = excluded.updated_at
            """,
            (
                session_key,
                json.dumps(data.get("followed_crops", [])),
                json.dumps(data.get("followed_markets", [])),
                data.get("watch_pct", 5.0),
                data.get("significant_pct", 10.0),
                data.get("critical_pct", 20.0),
                now_iso,
            ),
        )
    return get_market_watch_preferences(session_key)


def run_and_store_market_watch() -> List[Dict[str, Any]]:
    prefs = get_market_watch_preferences("default")
    thresholds = {
        "watch_pct": float(prefs["watch_pct"]),
        "significant_pct": float(prefs["significant_pct"]),
        "critical_pct": float(prefs["critical_pct"]),
    }
    history_rows = fetch_price_history(days=90)
    buyers = fetch_buyers()
    alerts = evaluate_market_watch_alerts(history_rows, buyers, thresholds)

    with get_connection() as conn:
        # Preserve read flags for unchanged (commodity, market_name, latest_date)
        existing_read = {
            (r["commodity"], r["market_name"], r["latest_date"]): r["is_read"]
            for r in conn.execute("SELECT commodity, market_name, latest_date, is_read FROM market_alerts").fetchall()
        }
        conn.execute("DELETE FROM market_alerts")
        for a in alerts:
            is_read = existing_read.get((a["commodity"], a["market_name"], a["latest_date"]), 0)
            conn.execute(
                """
                INSERT INTO market_alerts (
                    commodity, market_name, district, previous_price_per_kg, latest_price_per_kg,
                    avg_7d_price_per_kg, pct_change, previous_date, latest_date, source, source_type,
                    severity, downward_streak, best_alternative_market, best_alternative_price_per_kg,
                    matching_buyer_count, summary_note, suggested_action, is_read, is_demo_threshold, evaluated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    a["commodity"], a["market_name"], a["district"], a["previous_price_per_kg"],
                    a["latest_price_per_kg"], a["avg_7d_price_per_kg"], a["pct_change"],
                    a["previous_date"], a["latest_date"], a["source"], a["source_type"],
                    a["severity"], a["downward_streak"], a["best_alternative_market"],
                    a["best_alternative_price_per_kg"], a["matching_buyer_count"],
                    a["summary_note"], a["suggested_action"], is_read,
                    1 if a["is_demo_threshold"] else 0, a["evaluated_at"],
                ),
            )
    return fetch_market_alerts(include_read=True)


def fetch_market_alerts(include_read: bool = True, commodity: Optional[str] = None) -> List[Dict[str, Any]]:
    clauses: List[str] = []
    params: List[Any] = []
    if not include_read:
        clauses.append("is_read = 0")
    if commodity:
        clauses.append("LOWER(commodity) = LOWER(?)")
        params.append(normalize_commodity(commodity))
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        rows = conn.execute(
            f"""
            SELECT * FROM market_alerts {where}
            ORDER BY CASE severity WHEN 'CRITICAL' THEN 0 WHEN 'SIGNIFICANT' THEN 1 ELSE 2 END, pct_change ASC
            """,
            params,
        ).fetchall()
    return [dict(r) for r in rows]


def mark_market_alert_read(alert_id: int) -> bool:
    with get_connection() as conn:
        cur = conn.execute("UPDATE market_alerts SET is_read = 1 WHERE id = ?", (alert_id,))
    return cur.rowcount > 0


# --- Existing CRUD helpers preserved ---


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
        lid = row["id"]
        trk = f"BS-TRK-{lid:04d}"
        conn.execute("UPDATE farmer_listings SET tracking_id = ?, current_stage = 'PRODUCE_LISTED' WHERE id = ?", (trk, lid))
        conn.execute(
            """
            INSERT INTO consignment_tracking (
                listing_id, tracking_id, stage_index, stage_key, stage_label,
                actor_role, actor_name, location_name, notes, photo_data_url, next_expected_action, is_demo
            ) VALUES (?, ?, 1, 'PRODUCE_LISTED', 'Produce Listed', 'farmer', ?, ?, ?, ?, ?, 0)
            """,
            (
                lid, trk, data["farmer_name"], data["location_name"],
                f"Farmer registered {data['quantity_kg']} kg {data['crop_name']} at ₹{data['asking_rate_per_kg']}/kg",
                data.get("photo_data_url", ""),
                "Schedule hub collection slot or await buyer offer",
            ),
        )
        hrs = float(data.get("hours_since_harvest") or 2.0)
        h_dt = (datetime.now(timezone.utc) - timedelta(hours=hrs)).isoformat()
        conn.execute(
            """
            INSERT INTO harvest_records (
                listing_id, crop_name, variety, harvest_datetime, listed_datetime,
                maturity_stage, packaging_type, notes
            ) VALUES (?, ?, ?, ?, ?, 'Market Mature', ?, ?)
            """,
            (
                lid, norm_crop, data.get("variety", "") or "Standard",
                h_dt, datetime.now(timezone.utc).isoformat(),
                data.get("packaging_type", "") or data.get("storage_note", "") or "Ventilated crates",
                data.get("storage_note", ""),
            ),
        )
        row = conn.execute("SELECT * FROM farmer_listings WHERE id = ?", (lid,)).fetchone()
    reassess_listing_freshness(
        listing_id=lid,
        stage_key="PRODUCE_LISTED",
        actor_role="farmer",
        actor_name=data["farmer_name"],
        notes="Initial freshness calculation upon farmer produce listing",
    )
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


# --- Supply-Chain Database Operations: Hubs, Quality, Tracking, Shipments, UPI Payments ---


def _parse_hub_row(row: sqlite3.Row) -> Dict[str, Any]:
    item = dict(row)
    item["supported_commodities"] = json.loads(item["supported_commodities_json"])
    item["has_cold_storage"] = bool(item["has_cold_storage"])
    item["has_sorting_grading"] = bool(item["has_sorting_grading"])
    return item


def fetch_hubs() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM collection_hubs ORDER BY id").fetchall()
    return [_parse_hub_row(r) for r in rows]


def fetch_hub_by_id(hub_id: int) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM collection_hubs WHERE id = ?", (hub_id,)).fetchone()
    return _parse_hub_row(row) if row else None


def update_hub_capacity(hub_id: int, data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM collection_hubs WHERE id = ?", (hub_id,)).fetchone()
        if not existing:
            return None
        inc = data["incoming_stock_kg"] if data.get("incoming_stock_kg") is not None else existing["incoming_stock_kg"]
        outg = data["outgoing_stock_kg"] if data.get("outgoing_stock_kg") is not None else existing["outgoing_stock_kg"]
        conn.execute(
            """
            UPDATE collection_hubs
            SET available_capacity_kg = ?, status = ?, incoming_stock_kg = ?, outgoing_stock_kg = ?
            WHERE id = ?
            """,
            (data["available_capacity_kg"], data["status"], inc, outg, hub_id),
        )
        row = conn.execute("SELECT * FROM collection_hubs WHERE id = ?", (hub_id,)).fetchone()
    return _parse_hub_row(row)


def _stage_index_for(stage_key: str) -> tuple[int, str]:
    for idx, (key, label, _) in enumerate(TRACKING_STAGES, start=1):
        if key == stage_key:
            return idx, label
    return 1, stage_key


def append_tracking_stage(
    listing_id: int,
    stage_key: str,
    actor_role: str,
    actor_name: str,
    location_name: str,
    notes: str = "",
    photo_data_url: str = "",
    next_expected_action: str = "",
) -> Optional[Dict[str, Any]]:
    stage_idx, stage_label = _stage_index_for(stage_key)
    with get_connection() as conn:
        lot = conn.execute("SELECT id, tracking_id FROM farmer_listings WHERE id = ?", (listing_id,)).fetchone()
        if not lot:
            return None
        trk = lot["tracking_id"] or f"BS-TRK-{listing_id:04d}"
        conn.execute("UPDATE farmer_listings SET current_stage = ?, tracking_id = ? WHERE id = ?", (stage_key, trk, listing_id))
        cur = conn.execute(
            """
            INSERT INTO consignment_tracking (
                listing_id, tracking_id, stage_index, stage_key, stage_label,
                actor_role, actor_name, location_name, notes, photo_data_url, next_expected_action, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
            """,
            (listing_id, trk, stage_idx, stage_key, stage_label, actor_role, actor_name, location_name, notes, photo_data_url, next_expected_action),
        )
        row = conn.execute("SELECT * FROM consignment_tracking WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row)


def fetch_tracking_timeline(identifier: str) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        if identifier.isdigit():
            lot = conn.execute("SELECT * FROM farmer_listings WHERE id = ?", (int(identifier),)).fetchone()
        else:
            lot = conn.execute("SELECT * FROM farmer_listings WHERE UPPER(tracking_id) = UPPER(?)", (identifier.strip(),)).fetchone()
        if not lot:
            return None
        events = conn.execute(
            "SELECT * FROM consignment_tracking WHERE listing_id = ? ORDER BY stage_index ASC, id ASC",
            (lot["id"],),
        ).fetchall()
        inspections = conn.execute(
            "SELECT * FROM quality_inspections WHERE listing_id = ? ORDER BY id DESC",
            (lot["id"],),
        ).fetchall()
        shipment = conn.execute(
            "SELECT * FROM shipment_locations WHERE listing_id = ? ORDER BY id DESC LIMIT 1",
            (lot["id"],),
        ).fetchone()
    return {
        "listing": dict(lot),
        "events": [{**dict(e), "is_demo": bool(e["is_demo"])} for e in events],
        "latest_inspection": dict(inspections[0]) if inspections else None,
        "latest_shipment": dict(shipment) if shipment else None,
    }


def create_hub_booking(data: Dict[str, Any]) -> Dict[str, Any]:
    with get_connection() as conn:
        hub = conn.execute("SELECT * FROM collection_hubs WHERE id = ?", (data["hub_id"],)).fetchone()
        if not hub:
            raise ValueError("Hub not found")
        if hub["status"] == "UNAVAILABLE":
            raise ValueError("Selected hub is temporarily unavailable")
        if float(hub["available_capacity_kg"]) < float(data["quantity_kg"]):
            raise ValueError("Hub does not have enough remaining capacity for this quantity")

        cur = conn.execute(
            """
            INSERT INTO hub_bookings (
                booking_code, hub_id, listing_id, farmer_name, commodity, quantity_kg, scheduled_slot, status
            ) VALUES ('PENDING', ?, ?, ?, ?, ?, ?, 'SCHEDULED')
            """,
            (data["hub_id"], data["listing_id"], data["farmer_name"], data["commodity"], data["quantity_kg"], data["scheduled_slot"]),
        )
        bid = cur.lastrowid
        b_code = f"BS-HUB-{bid:04d}"
        conn.execute("UPDATE hub_bookings SET booking_code = ? WHERE id = ?", (b_code, bid))
        new_cap = max(0.0, float(hub["available_capacity_kg"]) - float(data["quantity_kg"]))
        new_status = "NEARLY_FULL" if new_cap < 800 else hub["status"]
        conn.execute(
            "UPDATE collection_hubs SET available_capacity_kg = ?, incoming_stock_kg = incoming_stock_kg + ?, status = ? WHERE id = ?",
            (new_cap, data["quantity_kg"], new_status, data["hub_id"]),
        )
        conn.execute("UPDATE farmer_listings SET assigned_hub_id = ? WHERE id = ?", (data["hub_id"], data["listing_id"]))
        row = conn.execute(
            "SELECT hb.*, ch.name AS hub_name FROM hub_bookings hb JOIN collection_hubs ch ON ch.id = hb.hub_id WHERE hb.id = ?",
            (bid,),
        ).fetchone()

    append_tracking_stage(
        listing_id=data["listing_id"],
        stage_key="COLLECTION_SCHEDULED",
        actor_role="farmer",
        actor_name=data["farmer_name"],
        location_name=hub["name"],
        notes=f"Slot {data['scheduled_slot']} ({b_code})",
        next_expected_action="Deliver produce to hub for weighing & quality inspection",
    )
    return dict(row)


def fetch_hub_bookings() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT hb.*, ch.name AS hub_name FROM hub_bookings hb JOIN collection_hubs ch ON ch.id = hb.hub_id ORDER BY hb.id DESC"
        ).fetchall()
    return [dict(r) for r in rows]


def fetch_hub_inventory(hub_id: Optional[int] = None) -> List[Dict[str, Any]]:
    with get_connection() as conn:
        if hub_id:
            rows = conn.execute(
                "SELECT hi.*, ch.name AS hub_name FROM hub_inventory hi JOIN collection_hubs ch ON ch.id = hi.hub_id WHERE hi.hub_id = ? ORDER BY hi.id DESC",
                (hub_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT hi.*, ch.name AS hub_name FROM hub_inventory hi JOIN collection_hubs ch ON ch.id = hi.hub_id ORDER BY hi.id DESC"
            ).fetchall()
    return [dict(r) for r in rows]


def record_quality_inspection(data: Dict[str, Any]) -> Dict[str, Any]:
    grade, status, criteria = evaluate_grade_from_criteria(
        commodity=data["commodity"],
        visible_damage_pct=float(data["visible_damage_pct"]),
        spoilage_pct=float(data["spoilage_pct"]),
        freshness=data["freshness"],
        requested_grade=data.get("assigned_grade"),
    )

    with get_connection() as conn:
        hub = conn.execute("SELECT * FROM collection_hubs WHERE id = ?", (data["hub_id"],)).fetchone()
        hub_name = hub["name"] if hub else "Collection Hub"
        cur = conn.execute(
            """
            INSERT INTO quality_inspections (
                inspection_code, listing_id, hub_id, commodity, quantity_received_kg,
                condition, freshness, size_uniformity, colour_appearance,
                visible_damage_pct, spoilage_pct, moisture_pct, criteria_used_json,
                assigned_grade, inspection_status, photo_data_url, inspector_name, notes, buyer_decision
            ) VALUES ('PENDING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
            """,
            (
                data["listing_id"], data["hub_id"], normalize_commodity(data["commodity"]),
                data["quantity_received_kg"], data["condition"], data["freshness"],
                data["size_uniformity"], data["colour_appearance"],
                data["visible_damage_pct"], data["spoilage_pct"], data.get("moisture_pct"),
                json.dumps(criteria), grade, status, data.get("photo_data_url", ""),
                data["inspector_name"], data.get("notes", ""),
            ),
        )
        iid = cur.lastrowid
        i_code = f"BS-QC-{iid:04d}"
        conn.execute("UPDATE quality_inspections SET inspection_code = ? WHERE id = ?", (i_code, iid))
        conn.execute(
            "INSERT INTO quality_audit_trail (inspection_id, listing_id, actor_role, actor_name, action, details) VALUES (?, ?, 'hub_operator', ?, 'INSPECTION_RECORDED', ?)",
            (iid, data["listing_id"], data["inspector_name"], f"Grade {grade} ({status}), damage {data['visible_damage_pct']}%"),
        )
        if grade in ("A", "B", "C"):
            conn.execute("UPDATE farmer_listings SET grade = ?, assigned_hub_id = ? WHERE id = ?", (grade, data["hub_id"], data["listing_id"]))
        # Update or insert hub inventory
        inv = conn.execute("SELECT id FROM hub_inventory WHERE listing_id = ?", (data["listing_id"],)).fetchone()
        if inv:
            conn.execute("UPDATE hub_inventory SET grade = ?, stock_status = 'GRADED', quantity_kg = ? WHERE id = ?", (grade, data["quantity_received_kg"], inv["id"]))
        else:
            conn.execute(
                "INSERT INTO hub_inventory (hub_id, listing_id, commodity, quantity_kg, grade, stock_status) VALUES (?, ?, ?, ?, ?, 'GRADED')",
                (data["hub_id"], data["listing_id"], normalize_commodity(data["commodity"]), data["quantity_received_kg"], grade),
            )
        conn.execute(
            "UPDATE hub_bookings SET status = 'RECEIVED' WHERE listing_id = ? AND hub_id = ?",
            (data["listing_id"], data["hub_id"]),
        )
        row = conn.execute(
            "SELECT qi.*, ch.name AS hub_name FROM quality_inspections qi JOIN collection_hubs ch ON ch.id = qi.hub_id WHERE qi.id = ?",
            (iid,),
        ).fetchone()

    append_tracking_stage(
        listing_id=data["listing_id"],
        stage_key="COLLECTED",
        actor_role="hub_operator",
        actor_name=data["inspector_name"],
        location_name=hub_name,
        notes=f"Received {data['quantity_received_kg']} kg at hub",
        next_expected_action="Quality inspection in progress",
    )
    append_tracking_stage(
        listing_id=data["listing_id"],
        stage_key="QUALITY_INSPECTION",
        actor_role="hub_operator",
        actor_name=data["inspector_name"],
        location_name=hub_name,
        notes=f"Condition: {data['condition']}, Freshness: {data['freshness']}, Damage: {data['visible_damage_pct']}%",
        photo_data_url=data.get("photo_data_url", ""),
        next_expected_action="Assign quality grade",
    )
    append_tracking_stage(
        listing_id=data["listing_id"],
        stage_key="GRADING_COMPLETED",
        actor_role="hub_operator",
        actor_name=data["inspector_name"],
        location_name=hub_name,
        notes=f"{i_code}: Assigned Grade {grade} ({status})",
        next_expected_action="Buyer review of inspection report",
    )
    append_tracking_stage(
        listing_id=data["listing_id"],
        stage_key="BUYER_REVIEW",
        actor_role="system",
        actor_name="BeleSiri Verification",
        location_name=hub_name,
        notes="Inspection report published to Buyer Portal",
        next_expected_action="Buyer to accept, request reinspection, or reject",
    )
    if data.get("photo_data_url"):
        with get_connection() as conn:
            conn.execute(
                "INSERT INTO crop_images (listing_id, image_role, angle_label, image_data_url) VALUES (?, 'hub_inspection', 'Hub Physical Inspection', ?)",
                (data["listing_id"], data["photo_data_url"]),
            )
    with get_connection() as conn:
        conn.execute(
            "INSERT INTO inspection_history (listing_id, event_source, actor_role, actor_name, summary, grade_snapshot, details_json) VALUES (?, 'HUMAN_HUB_INSPECTION', 'hub_operator', ?, ?, ?, ?)",
            (
                data["listing_id"],
                data["inspector_name"],
                f"Verified hub inspection at {hub_name}: {data['condition']}, spoilage {data['spoilage_pct']}%, damage {data['visible_damage_pct']}%",
                grade,
                json.dumps({"inspection_code": i_code, "freshness": data["freshness"], "spoilage_pct": data["spoilage_pct"]}),
            ),
        )
    reassess_listing_freshness(
        listing_id=int(data["listing_id"]),
        stage_key="GRADING_COMPLETED",
        actor_role="hub_operator",
        actor_name=data["inspector_name"],
        notes=f"Freshness updated after human hub inspection {i_code} (Grade {grade})",
    )

    out = dict(row)
    out["criteria_used"] = json.loads(out["criteria_used_json"])
    return out


def fetch_quality_reports(listing_id: Optional[int] = None) -> List[Dict[str, Any]]:
    with get_connection() as conn:
        if listing_id is not None:
            rows = conn.execute(
                "SELECT qi.*, ch.name AS hub_name FROM quality_inspections qi JOIN collection_hubs ch ON ch.id = qi.hub_id WHERE qi.listing_id = ? ORDER BY qi.id DESC",
                (listing_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT qi.*, ch.name AS hub_name FROM quality_inspections qi JOIN collection_hubs ch ON ch.id = qi.hub_id ORDER BY qi.id DESC"
            ).fetchall()
    out = []
    for r in rows:
        item = dict(r)
        item["criteria_used"] = json.loads(item["criteria_used_json"])
        out.append(item)
    return out


def fetch_quality_audit(listing_id: int) -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM quality_audit_trail WHERE listing_id = ? ORDER BY id DESC",
            (listing_id,),
        ).fetchall()
    return [dict(r) for r in rows]


def record_quality_decision(data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        conn.execute(
            "UPDATE quality_inspections SET buyer_decision = ?, buyer_reason = ? WHERE id = ?",
            (data["decision"], data.get("reason", ""), data["inspection_id"]),
        )
        conn.execute(
            "INSERT INTO quality_audit_trail (inspection_id, listing_id, actor_role, actor_name, action, details) VALUES (?, ?, 'buyer', ?, ?, ?)",
            (data["inspection_id"], data["listing_id"], data["buyer_name"], f"BUYER_{data['decision']}", data.get("reason", "")),
        )
        if data["decision"] == "REJECTED":
            conn.execute(
                "INSERT INTO notifications (target_role, title, message, notif_type) VALUES ('farmer', ?, ?, 'alert')",
                (
                    f"Buyer Rejected Quality on Listing #{data['listing_id']}",
                    f"Reason: {data.get('reason') or 'Quality mismatch'}. Options: request reinspection, route to another buyer, or revise offer.",
                ),
            )
        row = conn.execute(
            "SELECT qi.*, ch.name AS hub_name FROM quality_inspections qi JOIN collection_hubs ch ON ch.id = qi.hub_id WHERE qi.id = ?",
            (data["inspection_id"],),
        ).fetchone()
        if not row:
            return None

    next_act = (
        "Stage consignment for dispatch & UPI payment"
        if data["decision"] == "ACCEPTED"
        else "Reinspection requested or route to alternative buyer"
    )
    append_tracking_stage(
        listing_id=data["listing_id"],
        stage_key="BUYER_DECISION",
        actor_role="buyer",
        actor_name=data["buyer_name"],
        location_name=row["hub_name"],
        notes=f"Buyer {data['decision']}: {data.get('reason') or 'Grade confirmed'}",
        next_expected_action=next_act,
    )
    with get_connection() as conn:
        conn.execute(
            "INSERT INTO inspection_history (listing_id, event_source, actor_role, actor_name, summary, grade_snapshot, details_json) VALUES (?, 'BUYER_CONFIRMATION', 'buyer', ?, ?, ?, ?)",
            (
                data["listing_id"],
                data["buyer_name"],
                f"Buyer decision: {data['decision']} ({data.get('reason') or 'Quality report reviewed'})",
                row["assigned_grade"],
                json.dumps({"decision": data["decision"], "reason": data.get("reason", "")}),
            ),
        )
    out = dict(row)
    out["criteria_used"] = json.loads(out["criteria_used_json"])
    return out


def upsert_shipment_location(data: Dict[str, Any]) -> Dict[str, Any]:
    with get_connection() as conn:
        lot = conn.execute("SELECT tracking_id FROM farmer_listings WHERE id = ?", (data["listing_id"],)).fetchone()
        trk = (lot["tracking_id"] if lot and lot["tracking_id"] else f"BS-TRK-{data['listing_id']:04d}")
        cur = conn.execute(
            """
            INSERT INTO shipment_locations (
                listing_id, tracking_id, mode, lat, lng, location_label, speed_kmh, driver_name, eta_minutes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (data["listing_id"], trk, data["mode"], data["lat"], data["lng"], data["location_label"], data["speed_kmh"], data["driver_name"], data["eta_minutes"]),
        )
        row = conn.execute("SELECT * FROM shipment_locations WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row)


def fetch_latest_shipment(listing_id: int) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM shipment_locations WHERE listing_id = ? ORDER BY id DESC LIMIT 1",
            (listing_id,),
        ).fetchone()
    return dict(row) if row else None


def create_payment_order(data: Dict[str, Any]) -> Dict[str, Any]:
    with get_connection() as conn:
        ord_row = conn.execute("SELECT * FROM orders WHERE id = ?", (data["order_id"],)).fetchone()
        if not ord_row:
            raise ValueError("Order not found")

        fin = compute_order_financials(
            quantity_kg=float(ord_row["quantity_kg"]),
            price_per_kg=float(ord_row["agreed_price_per_kg"]),
            distance_km=float(data.get("distance_km", 30.0)),
        )
        _, is_live = get_payment_secret()
        gateway_mode = "LIVE_RAZORPAY" if is_live else "TEST_MODE_SIMULATED"
        vpa = data.get("upi_vpa", "buyer@okicici")
        masked_vpa = vpa[:3] + "***@" + vpa.split("@")[-1] if "@" in vpa else "buyer***@upi"

        cur = conn.execute(
            """
            INSERT INTO payments (
                payment_ref, order_id, listing_id, buyer_name, farmer_name,
                quantity_kg, price_per_kg, gross_amount_inr, transport_fee_inr,
                handling_fee_inr, commission_inr, other_charges_inr, net_farmer_payout_inr,
                payment_method, gateway_mode, gateway_order_id, upi_vpa_masked, upi_intent_uri,
                status, is_simulated
            ) VALUES ('PENDING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, '', 'PAYMENT_INITIATED', ?)
            """,
            (
                ord_row["id"], ord_row["listing_id"], data["buyer_name"], ord_row["farmer_name"],
                ord_row["quantity_kg"], ord_row["agreed_price_per_kg"],
                fin["gross_amount_inr"], fin["transport_fee_inr"], fin["handling_fee_inr"],
                fin["commission_inr"], fin["other_charges_inr"], fin["net_farmer_payout_inr"],
                data["payment_method"], gateway_mode, masked_vpa, 0 if is_live else 1,
            ),
        )
        pid = cur.lastrowid
        p_ref = f"BS-PAY-{pid:05d}"
        gw_order_id = f"order_bs_{pid:05d}"
        intent = (
            f"upi://pay?pa=belesiri.escrow@icici&pn=BeleSiri%20Farmer%20Escrow"
            f"&tr={p_ref}&am={fin['gross_amount_inr']:.2f}&cu=INR"
        )
        conn.execute(
            "UPDATE payments SET payment_ref = ?, gateway_order_id = ?, upi_intent_uri = ? WHERE id = ?",
            (p_ref, gw_order_id, intent, pid),
        )
        conn.execute(
            "INSERT INTO payment_events (payment_id, event_type, signature_verified, payload_summary) VALUES (?, 'ORDER_CREATED', 1, ?)",
            (pid, f"Gross ₹{fin['gross_amount_inr']} · Net Farmer Payout ₹{fin['net_farmer_payout_inr']}"),
        )
        row = conn.execute("SELECT * FROM payments WHERE id = ?", (pid,)).fetchone()

    append_tracking_stage(
        listing_id=ord_row["listing_id"],
        stage_key="PAYMENT_PROCESSING",
        actor_role="buyer",
        actor_name=data["buyer_name"],
        location_name="BeleSiri Payment Escrow",
        notes=f"{p_ref} initiated ({gateway_mode}) for ₹{fin['gross_amount_inr']}",
        next_expected_action="Verify payment provider confirmation",
    )
    out = dict(row)
    out["is_simulated"] = bool(out["is_simulated"])
    if out["is_simulated"]:
        # In explicit test mode only, provide deterministic test payment signature preview for test verification
        out["test_signature_preview"] = generate_payment_signature(gw_order_id, f"pay_test_{pid:05d}")
    return out


def verify_and_settle_payment(
    payment_id: int, gateway_order_id: str, gateway_payment_id: str, signature: str
) -> Dict[str, Any]:
    if not verify_payment_signature(gateway_order_id, gateway_payment_id, signature):
        with get_connection() as conn:
            conn.execute("UPDATE payments SET status = 'PAYMENT_FAILED' WHERE id = ?", (payment_id,))
            conn.execute(
                "INSERT INTO payment_events (payment_id, event_type, signature_verified, payload_summary) VALUES (?, 'SIGNATURE_FAILED', 0, 'Invalid HMAC signature')",
                (payment_id,),
            )
        raise ValueError("Payment signature verification failed")

    now_iso = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        pay = conn.execute("SELECT * FROM payments WHERE id = ?", (payment_id,)).fetchone()
        if not pay:
            raise ValueError("Payment not found")
        if pay["gateway_order_id"] != gateway_order_id:
            raise ValueError("Gateway order ID mismatch")

        conn.execute(
            "UPDATE payments SET status = 'PAID', gateway_payment_id = ?, verified_at = ? WHERE id = ?",
            (gateway_payment_id, now_iso, payment_id),
        )
        conn.execute(
            "UPDATE orders SET status = 'COMPLETED' WHERE id = ?",
            (pay["order_id"],),
        )
        conn.execute(
            "INSERT INTO payment_events (payment_id, event_type, signature_verified, payload_summary) VALUES (?, 'PAYMENT_VERIFIED', 1, ?)",
            (payment_id, f"Verified {gateway_payment_id}"),
        )

        lot = conn.execute("SELECT tracking_id FROM farmer_listings WHERE id = ?", (pay["listing_id"],)).fetchone()
        trk = lot["tracking_id"] if lot and lot["tracking_id"] else f"BS-TRK-{pay['listing_id']:04d}"
        deductions = round(
            float(pay["transport_fee_inr"]) + float(pay["handling_fee_inr"]) + float(pay["commission_inr"]) + float(pay["other_charges_inr"]),
            2,
        )
        existing_rcpt = conn.execute("SELECT id FROM transaction_receipts WHERE payment_id = ?", (payment_id,)).fetchone()
        if not existing_rcpt:
            rcpt_no = f"BS-RCPT-{payment_id:05d}"
            conn.execute(
                """
                INSERT INTO transaction_receipts (
                    receipt_number, payment_id, order_id, listing_id, tracking_id,
                    issued_to_farmer, issued_to_buyer, gross_amount_inr, deductions_inr,
                    net_farmer_payout_inr, gateway_mode, is_simulated, issued_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    rcpt_no, payment_id, pay["order_id"], pay["listing_id"], trk,
                    pay["farmer_name"], pay["buyer_name"], pay["gross_amount_inr"], deductions,
                    pay["net_farmer_payout_inr"], pay["gateway_mode"], pay["is_simulated"], now_iso,
                ),
            )
        conn.execute(
            "INSERT INTO notifications (target_role, title, message, notif_type) VALUES ('farmer', ?, ?, 'payment')",
            (
                f"Payment Verified ({pay['payment_ref']})",
                f"₹{pay['net_farmer_payout_inr']} net payout verified ({pay['gateway_mode']}) for Order #{pay['order_id']}.",
            ),
        )
        row = conn.execute("SELECT * FROM payments WHERE id = ?", (payment_id,)).fetchone()

    append_tracking_stage(
        listing_id=pay["listing_id"],
        stage_key="FINAL_QUALITY_CONFIRMATION",
        actor_role="buyer",
        actor_name=pay["buyer_name"],
        location_name="Buyer Destination",
        notes="Final condition confirmed upon receipt",
        next_expected_action="Complete verified payment settlement",
    )
    append_tracking_stage(
        listing_id=pay["listing_id"],
        stage_key="PAYMENT_COMPLETED",
        actor_role="system",
        actor_name="BeleSiri Verified Settlement",
        location_name="UPI Escrow",
        notes=f"Verified {gateway_payment_id} · Net farmer payout ₹{pay['net_farmer_payout_inr']}",
        next_expected_action="Transaction settled and receipt available",
    )
    out = dict(row)
    out["is_simulated"] = bool(out["is_simulated"])
    return out


def fetch_payments_history() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM payments ORDER BY id DESC").fetchall()
    return [{**dict(r), "is_simulated": bool(r["is_simulated"])} for r in rows]


def fetch_transaction_receipt(identifier: int) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM transaction_receipts WHERE id = ? OR payment_id = ? OR order_id = ?",
            (identifier, identifier, identifier),
        ).fetchone()
    if not row:
        return None
    out = dict(row)
    out["is_simulated"] = bool(out["is_simulated"])
    return out


# --- BeleSiri Crop Vision & Crop-Specific Freshness Monitor Persistence ---


def fetch_crop_metadata() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM crop_metadata ORDER BY category, commodity").fetchall()
    return [dict(r) for r in rows]


def upsert_crop_metadata(data: Dict[str, Any]) -> Dict[str, Any]:
    norm = normalize_commodity(data["commodity"])
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO crop_metadata (
                commodity, variety, category, ambient_min_hours, ambient_max_hours,
                cold_min_hours, cold_max_hours, recommended_temp_min_c, recommended_temp_max_c,
                recommended_humidity_min_pct, recommended_humidity_max_pct, storage_type,
                perishability_tier, respiration_behavior, source_reference, conditions_and_limitations
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(commodity) DO UPDATE SET
                variety = excluded.variety,
                category = excluded.category,
                ambient_min_hours = excluded.ambient_min_hours,
                ambient_max_hours = excluded.ambient_max_hours,
                cold_min_hours = excluded.cold_min_hours,
                cold_max_hours = excluded.cold_max_hours,
                recommended_temp_min_c = excluded.recommended_temp_min_c,
                recommended_temp_max_c = excluded.recommended_temp_max_c,
                recommended_humidity_min_pct = excluded.recommended_humidity_min_pct,
                recommended_humidity_max_pct = excluded.recommended_humidity_max_pct,
                storage_type = excluded.storage_type,
                perishability_tier = excluded.perishability_tier,
                respiration_behavior = excluded.respiration_behavior,
                source_reference = excluded.source_reference,
                conditions_and_limitations = excluded.conditions_and_limitations
            """,
            (
                norm, data.get("variety", "Standard"), data.get("category", "Vegetables"),
                data["ambient_min_hours"], data["ambient_max_hours"],
                data["cold_min_hours"], data["cold_max_hours"],
                data["recommended_temp_min_c"], data["recommended_temp_max_c"],
                data["recommended_humidity_min_pct"], data["recommended_humidity_max_pct"],
                data["storage_type"], data.get("perishability_tier", "PERISHABLE"),
                data.get("respiration_behavior", ""), data.get("source_reference", ""),
                data.get("conditions_and_limitations", ""),
            ),
        )
        row = conn.execute("SELECT * FROM crop_metadata WHERE LOWER(commodity) = LOWER(?)", (norm,)).fetchone()
    return dict(row)


def store_vision_analysis(
    listing_id: Optional[int],
    images: List[str],
    image_role: str,
    angle_labels: List[str],
    vision_result: Dict[str, Any],
) -> Dict[str, Any]:
    with get_connection() as conn:
        for idx, img_url in enumerate(images[:4]):
            lbl = angle_labels[idx] if idx < len(angle_labels) else f"Photo #{idx + 1}"
            conn.execute(
                "INSERT INTO crop_images (listing_id, image_role, angle_label, image_data_url, width, height) VALUES (?, ?, ?, ?, ?, ?)",
                (
                    listing_id,
                    image_role,
                    lbl,
                    img_url,
                    int((vision_result.get("pixel_metrics") or {}).get("width", 0)),
                    int((vision_result.get("pixel_metrics") or {}).get("height", 0)),
                ),
            )

        cur_rec = conn.execute(
            """
            INSERT INTO crop_recognition_results (
                listing_id, model_name, model_version, runtime, detected_crop, evaluated_for_crop,
                detected_variety, candidate_crops_json, secondary_commodities_json, confidence,
                uncertain, manual_inspection_recommended, recommendation, disclaimer, analyzed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                listing_id,
                vision_result["model_name"],
                vision_result["model_version"],
                vision_result["runtime"],
                vision_result["detected_crop"],
                vision_result["evaluated_for_crop"],
                vision_result["detected_variety"],
                json.dumps(vision_result["candidate_crops"]),
                json.dumps(vision_result["secondary_commodities"]),
                vision_result["confidence"],
                1 if vision_result["uncertain"] else 0,
                1 if vision_result["manual_inspection_recommended"] else 0,
                vision_result["recommendation"],
                vision_result["disclaimer"],
                vision_result["analyzed_at"],
            ),
        )
        rec_id = cur_rec.lastrowid

        cur_def = conn.execute(
            """
            INSERT INTO visual_defect_reports (
                recognition_id, listing_id, commodity, visible_condition, estimated_visual_quality,
                preliminary_grade, visible_defects_json, estimated_damage_pct,
                pixel_metrics_json, evaluation_criteria_json, image_quality_ok
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                rec_id,
                listing_id,
                vision_result["evaluated_for_crop"],
                vision_result["visible_condition"],
                vision_result["estimated_visual_quality"],
                vision_result["preliminary_grade"],
                json.dumps(vision_result["visible_defects"]),
                vision_result["estimated_damage_pct"],
                json.dumps(vision_result["pixel_metrics"]),
                json.dumps(vision_result["evaluation_criteria"]),
                1 if vision_result["pixel_metrics"].get("image_quality_ok", True) else 0,
            ),
        )
        defect_id = cur_def.lastrowid

        if listing_id is not None:
            conn.execute(
                "INSERT INTO inspection_history (listing_id, event_source, actor_role, actor_name, summary, grade_snapshot, details_json) VALUES (?, 'AI_PRELIMINARY', ?, ?, ?, ?, ?)",
                (
                    listing_id,
                    "farmer" if image_role == "farmer_upload" else "hub_operator",
                    f"Crop Vision ({vision_result['model_name']})",
                    f"AI preliminary screening ({vision_result['evaluated_for_crop']}): {vision_result['visible_condition']} · {', '.join(vision_result['visible_defects'][:2])}",
                    f"Prelim {vision_result['preliminary_grade'] or 'Uncertain'}",
                    json.dumps({"recognition_id": rec_id, "defect_id": defect_id, "confidence_pct": vision_result["confidence_pct"]}),
                ),
            )

    if listing_id is not None:
        reassess_listing_freshness(
            listing_id=listing_id,
            stage_key="PRODUCE_LISTED",
            actor_role="system",
            actor_name="BeleSiri Crop Vision",
            notes=f"Freshness updated from Crop Vision screening ({vision_result['visible_condition']})",
        )

    return {
        "recognition_id": rec_id,
        "defect_report_id": defect_id,
        **vision_result,
    }


def confirm_vision_crop(data: Dict[str, Any]) -> Dict[str, Any]:
    lid = int(data["listing_id"])
    confirmed_crop = normalize_commodity(data["confirmed_crop"])
    with get_connection() as conn:
        lot = conn.execute("SELECT * FROM farmer_listings WHERE id = ?", (lid,)).fetchone()
        if not lot:
            raise ValueError("Listing not found")

        rec_id = data.get("recognition_id")
        if rec_id:
            rec = conn.execute("SELECT * FROM crop_recognition_results WHERE id = ?", (rec_id,)).fetchone()
        else:
            rec = conn.execute(
                "SELECT * FROM crop_recognition_results WHERE listing_id = ? ORDER BY id DESC LIMIT 1",
                (lid,),
            ).fetchone()

        corrected = False
        if rec:
            corrected = rec["detected_crop"].lower() != confirmed_crop.lower()
            conn.execute(
                "UPDATE crop_recognition_results SET farmer_confirmed_crop = ?, farmer_corrected = ?, listing_id = ? WHERE id = ?",
                (confirmed_crop, 1 if corrected else 0, lid, rec["id"]),
            )
            conn.execute("UPDATE visual_defect_reports SET listing_id = ? WHERE recognition_id = ?", (lid, rec["id"]))
            conn.execute("UPDATE crop_images SET listing_id = ? WHERE listing_id IS NULL", (lid,))

        conn.execute(
            "UPDATE farmer_listings SET crop_name = ?, normalized_commodity = ? WHERE id = ?",
            (confirmed_crop, confirmed_crop, lid),
        )
        harvest_dt = data.get("harvest_datetime") or datetime.now(timezone.utc).isoformat()
        conn.execute(
            """
            INSERT INTO harvest_records (
                listing_id, crop_name, variety, harvest_datetime, listed_datetime,
                maturity_stage, packaging_type, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Confirmed by farmer')
            ON CONFLICT(listing_id) DO UPDATE SET
                crop_name = excluded.crop_name,
                variety = CASE WHEN excluded.variety != '' THEN excluded.variety ELSE harvest_records.variety END,
                harvest_datetime = excluded.harvest_datetime,
                maturity_stage = excluded.maturity_stage,
                packaging_type = CASE WHEN excluded.packaging_type != '' THEN excluded.packaging_type ELSE harvest_records.packaging_type END,
                updated_at = CURRENT_TIMESTAMP
            """,
            (
                lid,
                confirmed_crop,
                data.get("variety", ""),
                harvest_dt,
                datetime.now(timezone.utc).isoformat(),
                data.get("maturity_stage", "Market Mature"),
                data.get("packaging_type", ""),
            ),
        )

    freshness = reassess_listing_freshness(
        listing_id=lid,
        stage_key="PRODUCE_LISTED",
        actor_role="farmer",
        actor_name=lot["farmer_name"],
        notes=f"Farmer confirmed crop as {confirmed_crop}" + (" (manual correction)" if corrected else ""),
    )
    return {
        "listing_id": lid,
        "confirmed_crop": confirmed_crop,
        "farmer_corrected": corrected,
        "freshness": freshness,
    }


def fetch_vision_results(listing_id: int) -> Dict[str, Any]:
    with get_connection() as conn:
        imgs = conn.execute(
            "SELECT * FROM crop_images WHERE listing_id = ? ORDER BY id DESC",
            (listing_id,),
        ).fetchall()
        recs = conn.execute(
            "SELECT * FROM crop_recognition_results WHERE listing_id = ? ORDER BY id DESC",
            (listing_id,),
        ).fetchall()
        defs = conn.execute(
            "SELECT * FROM visual_defect_reports WHERE listing_id = ? ORDER BY id DESC",
            (listing_id,),
        ).fetchall()
        human_qc = conn.execute(
            "SELECT qi.*, ch.name AS hub_name FROM quality_inspections qi JOIN collection_hubs ch ON ch.id = qi.hub_id WHERE qi.listing_id = ? ORDER BY qi.id DESC LIMIT 1",
            (listing_id,),
        ).fetchone()

    parsed_recs = []
    for r in recs:
        item = dict(r)
        item["candidate_crops"] = json.loads(item["candidate_crops_json"])
        item["secondary_commodities"] = json.loads(item["secondary_commodities_json"])
        item["uncertain"] = bool(item["uncertain"])
        item["manual_inspection_recommended"] = bool(item["manual_inspection_recommended"])
        item["farmer_corrected"] = bool(item["farmer_corrected"])
        parsed_recs.append(item)

    parsed_defs = []
    for d in defs:
        item = dict(d)
        item["visible_defects"] = json.loads(item["visible_defects_json"])
        item["pixel_metrics"] = json.loads(item["pixel_metrics_json"])
        item["evaluation_criteria"] = json.loads(item["evaluation_criteria_json"])
        item["image_quality_ok"] = bool(item["image_quality_ok"])
        parsed_defs.append(item)

    return {
        "listing_id": listing_id,
        "images": [dict(i) for i in imgs],
        "recognition_results": parsed_recs,
        "defect_reports": parsed_defs,
        "latest_ai_recognition": parsed_recs[0] if parsed_recs else None,
        "latest_ai_defect": parsed_defs[0] if parsed_defs else None,
        "latest_human_inspection": dict(human_qc) if human_qc else None,
    }


def record_storage_condition(data: Dict[str, Any]) -> Dict[str, Any]:
    lid = int(data["listing_id"])
    with get_connection() as conn:
        lot = conn.execute("SELECT id FROM farmer_listings WHERE id = ?", (lid,)).fetchone()
        if not lot:
            raise ValueError("Listing not found")
        cur = conn.execute(
            """
            INSERT INTO storage_conditions (
                listing_id, hub_id, storage_type, temperature_c, humidity_pct,
                packaging_type, sensor_or_manual, recorded_by, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                lid, data.get("hub_id"), data["storage_type"], data.get("temperature_c"),
                data.get("humidity_pct"), data.get("packaging_type", ""),
                data.get("sensor_or_manual", "MANUAL_LOGGED"), data.get("recorded_by", "Hub Operator"),
                data.get("notes", ""),
            ),
        )
        conn.execute(
            "INSERT INTO inspection_history (listing_id, event_source, actor_role, actor_name, summary, grade_snapshot, details_json) VALUES (?, 'STORAGE_UPDATE', 'hub_operator', ?, ?, '', ?)",
            (
                lid,
                data.get("recorded_by", "Hub Operator"),
                f"Storage updated: {data['storage_type']}"
                + (f", {data['temperature_c']}°C" if data.get("temperature_c") is not None else "")
                + (f", {data['humidity_pct']}% RH" if data.get("humidity_pct") is not None else ""),
                json.dumps({"temperature_c": data.get("temperature_c"), "humidity_pct": data.get("humidity_pct")}),
            ),
        )
        if data.get("hub_id"):
            conn.execute("UPDATE farmer_listings SET assigned_hub_id = ? WHERE id = ?", (data["hub_id"], lid))
        row = conn.execute("SELECT * FROM storage_conditions WHERE id = ?", (cur.lastrowid,)).fetchone()

    freshness = reassess_listing_freshness(
        listing_id=lid,
        stage_key=None,
        actor_role="hub_operator",
        actor_name=data.get("recorded_by", "Hub Operator"),
        notes="Freshness recalculated from newly recorded storage conditions",
    )
    return {"storage_condition": dict(row), "freshness": freshness}


def reassess_listing_freshness(
    listing_id: int,
    stage_key: Optional[str] = None,
    actor_role: str = "system",
    actor_name: str = "BeleSiri Monitor",
    notes: str = "",
) -> Dict[str, Any]:
    with get_connection() as conn:
        lot_row = conn.execute("SELECT * FROM farmer_listings WHERE id = ?", (listing_id,)).fetchone()
        if not lot_row:
            raise ValueError("Listing not found")
        lot = dict(lot_row)
        catalog = [dict(r) for r in conn.execute("SELECT * FROM crop_metadata").fetchall()]
        meta = resolve_metadata_for_crop(lot.get("normalized_commodity") or lot["crop_name"], catalog)
        harvest_row = conn.execute("SELECT * FROM harvest_records WHERE listing_id = ?", (listing_id,)).fetchone()
        storage_row = conn.execute("SELECT * FROM storage_conditions WHERE listing_id = ? ORDER BY id DESC LIMIT 1", (listing_id,)).fetchone()
        defect_row = conn.execute("SELECT * FROM visual_defect_reports WHERE listing_id = ? ORDER BY id DESC LIMIT 1", (listing_id,)).fetchone()
        qc_row = conn.execute("SELECT * FROM quality_inspections WHERE listing_id = ? ORDER BY id DESC LIMIT 1", (listing_id,)).fetchone()

        assessment = calculate_freshness_assessment(
            listing=lot,
            metadata=meta,
            harvest_record=dict(harvest_row) if harvest_row else None,
            storage_condition=dict(storage_row) if storage_row else None,
            latest_ai_defect=dict(defect_row) if defect_row else None,
            latest_human_qc=dict(qc_row) if qc_row else None,
            stage_key=stage_key,
        )

        cur = conn.execute(
            """
            INSERT INTO freshness_assessments (
                listing_id, stage_key, remaining_min_hours, remaining_max_hours,
                estimated_usable_window_text, freshness_status, spoilage_risk,
                confidence_level, deteriorating_faster, recommended_action,
                inputs_used_json, missing_inputs_json, explanation, assessed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                listing_id,
                assessment["stage_key"],
                assessment["remaining_min_hours"],
                assessment["remaining_max_hours"],
                assessment["estimated_usable_window_text"],
                assessment["freshness_status"],
                assessment["spoilage_risk"],
                assessment["confidence_level"],
                1 if assessment["deteriorating_faster"] else 0,
                assessment["recommended_action"],
                json.dumps(assessment["inputs_used"]),
                json.dumps(assessment["missing_inputs"]),
                assessment["explanation"],
                assessment["assessed_at"],
            ),
        )
        assessment["id"] = cur.lastrowid

        # Refresh active spoilage alerts for this listing
        alerts = evaluate_freshness_alerts(
            listing=lot,
            assessment=assessment,
            metadata=meta,
            storage_condition=dict(storage_row) if storage_row else None,
            latest_human_qc=dict(qc_row) if qc_row else None,
        )
        conn.execute("DELETE FROM spoilage_alerts WHERE listing_id = ?", (listing_id,))
        for a in alerts:
            conn.execute(
                """
                INSERT INTO spoilage_alerts (
                    listing_id, tracking_id, commodity, alert_type, severity,
                    freshness_status, reason, recommended_action, data_snapshot_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    a["listing_id"], a["tracking_id"], a["commodity"], a["alert_type"],
                    a["severity"], a["freshness_status"], a["reason"], a["recommended_action"],
                    json.dumps(a["data_snapshot"]),
                ),
            )
            if a["severity"] == "CRITICAL":
                conn.execute(
                    "INSERT INTO notifications (target_role, title, message, notif_type) VALUES ('farmer', ?, ?, 'alert')",
                    (f"Freshness Alert – {a['commodity']}", f"{a['reason']} {a['recommended_action']}"),
                )

        if notes:
            conn.execute(
                "INSERT INTO inspection_history (listing_id, event_source, actor_role, actor_name, summary, grade_snapshot, details_json) VALUES (?, 'FRESHNESS_REASSESSMENT', ?, ?, ?, ?, ?)",
                (
                    listing_id,
                    actor_role,
                    actor_name,
                    notes,
                    assessment["freshness_status"],
                    json.dumps({"window": assessment["estimated_usable_window_text"], "risk": assessment["spoilage_risk"]}),
                ),
            )

    return {
        **assessment,
        "crop_metadata": meta,
        "alerts_generated": len(alerts),
    }


def fetch_freshness_estimate(listing_id: int) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        lot_row = conn.execute("SELECT * FROM farmer_listings WHERE id = ?", (listing_id,)).fetchone()
        if not lot_row:
            return None
        lot = dict(lot_row)
        catalog = [dict(r) for r in conn.execute("SELECT * FROM crop_metadata").fetchall()]
        meta = resolve_metadata_for_crop(lot.get("normalized_commodity") or lot["crop_name"], catalog)
        harvest_row = conn.execute("SELECT * FROM harvest_records WHERE listing_id = ?", (listing_id,)).fetchone()
        storage_row = conn.execute("SELECT * FROM storage_conditions WHERE listing_id = ? ORDER BY id DESC LIMIT 1", (listing_id,)).fetchone()
        fa_row = conn.execute("SELECT * FROM freshness_assessments WHERE listing_id = ? ORDER BY id DESC LIMIT 1", (listing_id,)).fetchone()
        rec_row = conn.execute("SELECT * FROM crop_recognition_results WHERE listing_id = ? ORDER BY id DESC LIMIT 1", (listing_id,)).fetchone()
        def_row = conn.execute("SELECT * FROM visual_defect_reports WHERE listing_id = ? ORDER BY id DESC LIMIT 1", (listing_id,)).fetchone()
        qc_row = conn.execute("SELECT qi.*, ch.name AS hub_name FROM quality_inspections qi JOIN collection_hubs ch ON ch.id = qi.hub_id WHERE qi.listing_id = ? ORDER BY qi.id DESC LIMIT 1", (listing_id,)).fetchone()
        alert_rows = conn.execute("SELECT * FROM spoilage_alerts WHERE listing_id = ? ORDER BY id DESC", (listing_id,)).fetchall()

    if not fa_row:
        latest_assessment = reassess_listing_freshness(listing_id=listing_id)
    else:
        latest_assessment = {
            **dict(fa_row),
            "deteriorating_faster": bool(fa_row["deteriorating_faster"]),
            "inputs_used": json.loads(fa_row["inputs_used_json"]),
            "missing_inputs": json.loads(fa_row["missing_inputs_json"]),
        }

    comparison = {
        "ai_preliminary": (
            {
                "detected_crop": rec_row["detected_crop"],
                "preliminary_grade": def_row["preliminary_grade"] if def_row else None,
                "visible_condition": def_row["visible_condition"] if def_row else None,
                "confidence_pct": round(float(rec_row["confidence"]) * 100.0, 1),
                "analyzed_at": rec_row["analyzed_at"],
                "disclaimer": rec_row["disclaimer"],
            }
            if rec_row
            else None
        ),
        "human_hub_inspection": (
            {
                "inspection_code": qc_row["inspection_code"],
                "hub_name": qc_row["hub_name"],
                "assigned_grade": qc_row["assigned_grade"],
                "freshness": qc_row["freshness"],
                "spoilage_pct": qc_row["spoilage_pct"],
                "inspector_name": qc_row["inspector_name"],
                "inspected_at": qc_row["inspected_at"],
            }
            if qc_row
            else None
        ),
        "buyer_acceptance": (
            {
                "decision": qc_row["buyer_decision"],
                "reason": qc_row["buyer_reason"],
            }
            if qc_row
            else None
        ),
    }

    return {
        "listing": lot,
        "crop_metadata": meta,
        "harvest_record": dict(harvest_row) if harvest_row else None,
        "storage_condition": dict(storage_row) if storage_row else None,
        "assessment": latest_assessment,
        "comparison": comparison,
        "alerts": [
            {**dict(a), "is_read": bool(a["is_read"]), "data_snapshot": json.loads(a["data_snapshot_json"])}
            for a in alert_rows
        ],
    }


def fetch_freshness_alerts(unread_only: bool = False, commodity: Optional[str] = None) -> List[Dict[str, Any]]:
    clauses: List[str] = []
    params: List[Any] = []
    if unread_only:
        clauses.append("is_read = 0")
    if commodity:
        clauses.append("LOWER(commodity) = LOWER(?)")
        params.append(normalize_commodity(commodity))
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        rows = conn.execute(
            f"SELECT * FROM spoilage_alerts {where} ORDER BY CASE severity WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 WHEN 'MODERATE' THEN 3 ELSE 4 END, id DESC",
            params,
        ).fetchall()
    return [
        {**dict(r), "is_read": bool(r["is_read"]), "data_snapshot": json.loads(r["data_snapshot_json"])}
        for r in rows
    ]


def mark_freshness_alert_read(alert_id: int) -> bool:
    with get_connection() as conn:
        cur = conn.execute("UPDATE spoilage_alerts SET is_read = 1 WHERE id = ?", (alert_id,))
    return cur.rowcount > 0


def fetch_freshness_dashboard(
    commodity: Optional[str] = None,
    hub_id: Optional[int] = None,
    district: Optional[str] = None,
    status: Optional[str] = None,
    days: int = 30,
) -> Dict[str, Any]:
    with get_connection() as conn:
        lots = conn.execute("SELECT * FROM farmer_listings ORDER BY id DESC").fetchall()
        hubs = {h["id"]: h["name"] for h in conn.execute("SELECT id, name FROM collection_hubs").fetchall()}
        fa_latest: Dict[int, Dict[str, Any]] = {}
        for r in conn.execute("SELECT * FROM freshness_assessments ORDER BY id ASC").fetchall():
            fa_latest[r["listing_id"]] = {
                **dict(r),
                "deteriorating_faster": bool(r["deteriorating_faster"]),
                "inputs_used": json.loads(r["inputs_used_json"]),
                "missing_inputs": json.loads(r["missing_inputs_json"]),
            }
        storage_latest: Dict[int, Dict[str, Any]] = {}
        for s in conn.execute("SELECT * FROM storage_conditions ORDER BY id ASC").fetchall():
            storage_latest[s["listing_id"]] = dict(s)
        qc_latest: Dict[int, Dict[str, Any]] = {}
        for q in conn.execute("SELECT * FROM quality_inspections ORDER BY id ASC").fetchall():
            qc_latest[q["listing_id"]] = dict(q)

        # Average listing-to-collection lead time from tracking events where COLLECTED stage exists
        col_rows = conn.execute(
            """
            SELECT ct_col.listing_id, ct_col.created_at AS col_at, fl.created_at AS list_at
            FROM consignment_tracking ct_col
            JOIN farmer_listings fl ON fl.id = ct_col.listing_id
            WHERE ct_col.stage_key = 'COLLECTED'
            """
        ).fetchall()

    lead_hours: List[float] = []
    for cr in col_rows:
        try:
            dt1 = datetime.fromisoformat(str(cr["list_at"]).replace(" ", "T"))
            dt2 = datetime.fromisoformat(str(cr["col_at"]).replace(" ", "T"))
            diff = max(0.0, (dt2 - dt1).total_seconds() / 3600.0)
            lead_hours.append(diff)
        except ValueError:
            pass

    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")
    items: List[Dict[str, Any]] = []
    for r in lots:
        lot = dict(r)
        if str(lot.get("created_at", ""))[:10] and str(lot["created_at"])[:10] < cutoff and days < 365:
            pass
        fa = fa_latest.get(lot["id"])
        st = storage_latest.get(lot["id"])
        qc = qc_latest.get(lot["id"])
        norm_comm = lot.get("normalized_commodity") or normalize_commodity(lot["crop_name"])

        if commodity and norm_comm.lower() != normalize_commodity(commodity).lower():
            continue
        if hub_id and lot.get("assigned_hub_id") != hub_id:
            continue
        if district and (lot.get("district") or lot["location_name"]).lower() != district.strip().lower():
            continue
        if status and (not fa or fa["freshness_status"] != status):
            continue

        missing_storage = (st is None) or (st.get("temperature_c") is None)
        items.append(
            {
                "listing_id": lot["id"],
                "tracking_id": lot.get("tracking_id") or f"BS-TRK-{lot['id']:04d}",
                "farmer_name": lot["farmer_name"],
                "commodity": norm_comm,
                "quantity_kg": lot["quantity_kg"],
                "district": lot.get("district") or lot["location_name"],
                "hub_id": lot.get("assigned_hub_id"),
                "hub_name": hubs.get(lot.get("assigned_hub_id"), "Unassigned"),
                "grade": qc["assigned_grade"] if qc else lot["grade"],
                "human_inspected": qc is not None,
                "current_stage": lot.get("current_stage") or "PRODUCE_LISTED",
                "is_demo": bool(lot.get("is_demo", 0)),
                "freshness_status": fa["freshness_status"] if fa else "UNKNOWN",
                "spoilage_risk": fa["spoilage_risk"] if fa else "UNKNOWN",
                "estimated_usable_window_text": fa["estimated_usable_window_text"] if fa else "Assessment pending",
                "confidence_level": fa["confidence_level"] if fa else "LOW",
                "deteriorating_faster": fa["deteriorating_faster"] if fa else False,
                "recommended_action": fa["recommended_action"] if fa else "Run freshness monitor",
                "missing_storage_info": missing_storage,
                "temperature_c": st.get("temperature_c") if st else None,
                "humidity_pct": st.get("humidity_pct") if st else None,
                "assessed_at": fa["assessed_at"] if fa else lot["created_at"],
            }
        )

    crop_dist_map: Dict[str, Dict[str, Any]] = {}
    for it in items:
        entry = crop_dist_map.setdefault(
            it["commodity"],
            {"commodity": it["commodity"], "total_lots": 0, "fresh_or_good": 0, "urgent_or_risk": 0},
        )
        entry["total_lots"] += 1
        if it["freshness_status"] in ("FRESH", "GOOD"):
            entry["fresh_or_good"] += 1
        elif it["freshness_status"] in ("USE_OR_DISPATCH_SOON", "HIGH_SPOILAGE_RISK", "SPOILED_REJECTED"):
            entry["urgent_or_risk"] += 1

    return {
        "kpis": {
            "total_active_consignments": len(items),
            "fresh_consignments": sum(1 for i in items if i["freshness_status"] in ("FRESH", "GOOD")),
            "urgent_dispatch_consignments": sum(1 for i in items if i["freshness_status"] in ("USE_OR_DISPATCH_SOON", "FRESHNESS_DECLINING")),
            "high_spoilage_risk_consignments": sum(1 for i in items if i["freshness_status"] in ("HIGH_SPOILAGE_RISK", "SPOILED_REJECTED")),
            "recently_inspected_count": sum(1 for i in items if i["human_inspected"]),
            "missing_storage_info_count": sum(1 for i in items if i["missing_storage_info"]),
            "avg_listing_to_collection_hours": round(sum(lead_hours) / len(lead_hours), 1) if lead_hours else None,
        },
        "freshness_by_crop": list(crop_dist_map.values()),
        "consignments": items,
        "alerts": fetch_freshness_alerts(unread_only=False, commodity=commodity),
    }


def fetch_consignment_freshness_history(identifier: str) -> Optional[Dict[str, Any]]:
    trk_data = fetch_tracking_timeline(identifier)
    if not trk_data:
        return None
    lid = int(trk_data["listing"]["id"])
    with get_connection() as conn:
        assessments = conn.execute(
            "SELECT * FROM freshness_assessments WHERE listing_id = ? ORDER BY id DESC",
            (lid,),
        ).fetchall()
        history = conn.execute(
            "SELECT * FROM inspection_history WHERE listing_id = ? ORDER BY id DESC",
            (lid,),
        ).fetchall()
        storage_logs = conn.execute(
            "SELECT * FROM storage_conditions WHERE listing_id = ? ORDER BY id DESC",
            (lid,),
        ).fetchall()

    return {
        "listing_id": lid,
        "tracking_id": trk_data["listing"].get("tracking_id") or f"BS-TRK-{lid:04d}",
        "freshness_assessments": [
            {
                **dict(a),
                "deteriorating_faster": bool(a["deteriorating_faster"]),
                "inputs_used": json.loads(a["inputs_used_json"]),
                "missing_inputs": json.loads(a["missing_inputs_json"]),
            }
            for a in assessments
        ],
        "inspection_history": [
            {**dict(h), "details": json.loads(h["details_json"])}
            for h in history
        ],
        "storage_logs": [dict(s) for s in storage_logs],
    }
